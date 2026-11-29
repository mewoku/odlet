using System;
using System.Collections.Generic;
using Ronriku.Domain.Figures;
using Ronriku.Domain.Player;
using Ronriku.Domain.Shop;
using Ronriku.Presentation.Accessibility;
using Ronriku.Presentation.Components;
using Ronriku.Presentation.Voxels;
using UnityEngine;
using UnityEngine.UIElements;

namespace Ronriku.Presentation.Screens
{
    /// <summary>
    /// Daily figure shelf as one stage: the current figure stands in its scenery, the details sit below the ground. Swipe
    /// and the figure follows the finger while the next one walks in from the edge and the scenery fades into the next
    /// figure's home. Arrows, the scroll wheel and the thumbnail strip do the same. The scenery fills the whole window,
    /// behind the top bar and the tab bar, so the stage has no edges.
    /// </summary>
    public sealed class ShopScreen : VisualElement
    {
        private static readonly string[] Lore =
        {
            "Solves the daily before breakfast. Never says how.",
            "Collects odd cubes. Claims each one hums a different note.",
            "Once rotated a whole board with one look.",
            "Walked out of the Lab with a shadow that was not theirs.",
            "Keeps score in chalk on the back of a boss door.",
            "Trains on mirror puzzles until the reflection blinks first.",
            "Swears the Link paths spell a name if you squint.",
            "Never lost a streak. Never mentions the one before that.",
            "Arrived on a ball that rolled off the arrow maze.",
            "Reads patterns in rain, crowds and chiptune drums."
        };

        /// <summary>Where the ground sits on the stage; the details live below it.</summary>
        private const float GroundLine = 0.6f;
        private const float HeaderHeight = 48f;
        private const float DragSlop = 8f;
        private const float SettleSeconds = 0.22f;

        private readonly PlayerProfile _profile;
        private readonly Func<ShopItem, PurchaseResult> _buy;
        private readonly IReadOnlyList<ShopItem> _shelf;
        private readonly Dictionary<int, VoxelView> _figures = new Dictionary<int, VoxelView>();
        private readonly List<VisualElement> _thumbs = new List<VisualElement>();
        private readonly VisualElement _stage;
        private readonly VisualElement _backdrop;
        private readonly Scenery _scenery;
        private readonly Scenery _incoming;
        private readonly VisualElement _details;
        private Button _previous;
        private Button _next;
        private int _index;
        private float _offset;
        private int _pointer = -1;
        private Vector2 _pointerStart;
        private float _pointerStartTime;
        private bool _dragging;
        private IVisualElementScheduledItem _settle;

        public ShopScreen(PlayerProfile profile, IReadOnlyList<ShopItem> shelf, Func<TimeSpan> untilRefresh,
            Func<ShopItem, PurchaseResult> buy, VisualElement backdrop = null)
        {
            _profile = profile;
            _buy = buy;
            _shelf = shelf;
            name = "shop";
            style.flexGrow = 1;

            _stage = new VisualElement { name = "shop-picker" };
            _stage.style.flexGrow = 1;
            _stage.style.overflow = Overflow.Hidden;
            _stage.RegisterCallback<PointerDownEvent>(OnDown, TrickleDown.TrickleDown);
            _stage.RegisterCallback<PointerMoveEvent>(OnMove, TrickleDown.TrickleDown);
            _stage.RegisterCallback<PointerUpEvent>(OnUp, TrickleDown.TrickleDown);
            _stage.RegisterCallback<PointerCancelEvent>(e => Cancel(e.pointerId), TrickleDown.TrickleDown);
            _stage.RegisterCallback<WheelEvent>(OnWheel);
            _stage.RegisterCallback<GeometryChangedEvent>(_ => Place());
            Add(_stage);

            // Without a window backdrop (tests, other hosts) the scenery stays inside the stage.
            _backdrop = backdrop ?? _stage;
            _scenery = Backdrop();
            _incoming = Backdrop();
            _incoming.style.opacity = 0;

            _details = new VisualElement { name = "shop-info" };
            _details.style.position = Position.Absolute;
            _details.style.left = _details.style.right = RonrikuTheme.Gutter;
            _details.style.top = Length.Percent(GroundLine * 100f + 2f);
            _details.style.bottom = 12;
            _stage.Add(_details);

            _stage.Add(BuildHeader(untilRefresh));
            if (_shelf.Count > 1)
            {
                _previous = Arrow("<", -1);
                _next = Arrow(">", 1);
                _stage.Add(_previous);
                _stage.Add(_next);
            }
            Add(BuildThumbnails());

            if (_shelf.Count > 0) Show(0);
        }

        private Scenery Backdrop()
        {
            var scenery = new Scenery(SceneryKind.Forest) { GroundLine = GroundLine };
            scenery.style.position = Position.Absolute;
            scenery.style.left = scenery.style.right = scenery.style.top = scenery.style.bottom = 0;
            if (_backdrop == _stage) _stage.Add(scenery);
            else _backdrop.Add(scenery);
            return scenery;
        }

        private VisualElement BuildHeader(Func<TimeSpan> untilRefresh)
        {
            var header = UiFactory.Row();
            header.pickingMode = PickingMode.Ignore;
            header.style.position = Position.Absolute;
            header.style.left = header.style.right = RonrikuTheme.Gutter;
            header.style.top = 0;
            header.style.height = HeaderHeight;
            var heading = UiFactory.Heading("FIGURE SHOP", 20, RonrikuTheme.Pattern.Accent);
            heading.style.flexGrow = 1;
            heading.style.unityTextAlign = TextAnchor.MiddleLeft;
            header.Add(heading);
            var timer = UiFactory.Heading(string.Empty, 12, RonrikuTheme.Text);
            timer.name = "shop-timer";
            header.Add(timer);
            void Tick()
            {
                TimeSpan left = untilRefresh();
                timer.text = $"NEW IN {(int)left.TotalHours:00}:{left.Minutes:00}";
            }
            Tick();
            timer.schedule.Execute(Tick).Every(1000);
            return header;
        }

        // ---------------------------------------------------------------- figures and scenery

        private void Show(int index)
        {
            _index = Mathf.Clamp(index, 0, _shelf.Count - 1);

            // The current figure and its neighbours exist; the rest are released.
            var stale = new List<int>();
            foreach (int key in _figures.Keys)
                if (Mathf.Abs(key - _index) > 1) stale.Add(key);
            foreach (int key in stale)
            {
                _figures[key].parent.RemoveFromHierarchy();
                _figures.Remove(key);
            }
            for (int i = _index - 1; i <= _index + 1; i++)
                if (i >= 0 && i < _shelf.Count && !_figures.ContainsKey(i)) _figures[i] = AddFigure(_shelf[i]);

            _scenery.Set(Scenery.ForSeed(_shelf[_index].Seed));
            FillDetails(_shelf[_index]);
            if (_previous != null)
            {
                _previous.style.display = _index > 0 ? DisplayStyle.Flex : DisplayStyle.None;
                _next.style.display = _index < _shelf.Count - 1 ? DisplayStyle.Flex : DisplayStyle.None;
            }
            for (int i = 0; i < _thumbs.Count; i++)
            {
                bool active = i == _index;
                Color rarity = RarityColour(_shelf[i].Figure.Rarity);
                UiFactory.SetBorder(_thumbs[i], active ? 3 : 2, active ? rarity : RonrikuTheme.Line);
                _thumbs[i].style.backgroundColor = active ? RonrikuTheme.WithAlpha(rarity, 0.22f) : RonrikuTheme.WithAlpha(RonrikuTheme.Surface, 0.9f);
            }
            Place();
        }

        private VoxelView AddFigure(ShopItem item)
        {
            var slot = new VisualElement { pickingMode = PickingMode.Ignore };
            slot.style.position = Position.Absolute;
            var figure = new VoxelView(item.Figure, 160, 22f, false) { name = "shop-figure" };
            figure.style.flexGrow = 1;
            slot.Add(figure);
            // Above the scenery, below the details and header.
            _stage.Insert(_stage.IndexOf(_details), slot);
            return figure;
        }

        /// <summary>Lays out the figures and blends the scenery for the current drag offset.</summary>
        private void Place()
        {
            float width = _stage.resolvedStyle.width, height = _stage.resolvedStyle.height;
            if (float.IsNaN(width) || width <= 0 || float.IsNaN(height)) return;
            float ground = height * GroundLine;
            AlignGround(ground);
            foreach (var pair in _figures)
            {
                VoxelView figure = pair.Value;
                float feet = figure.GroundFraction;
                // The model reaches as far above the middle of its render as its feet reach below it.
                float size = Mathf.Min(width, (ground - HeaderHeight) / (2f * feet - 1f + 0.06f));
                VisualElement slot = figure.parent;
                slot.style.width = slot.style.height = size;
                slot.style.left = (width - size) * 0.5f;
                slot.style.top = ground - size * (feet + 0.01f);
                slot.style.translate = new Translate((pair.Key - _index) * width + _offset, 0);
            }

            // The scenery of the figure coming in fades over the current one as it crosses the stage.
            int neighbour = _index - Math.Sign(_offset);
            float blend = Mathf.Clamp01(Mathf.Abs(_offset) / width);
            if (neighbour >= 0 && neighbour < _shelf.Count && blend > 0f)
            {
                _incoming.Set(Scenery.ForSeed(_shelf[neighbour].Seed));
                _incoming.style.opacity = blend;
            }
            else _incoming.style.opacity = 0;
            _details.style.opacity = 1f - Mathf.Clamp01(Mathf.Abs(_offset) / (width * 0.4f));
        }

        /// <summary>Puts the window-wide scenery's ground exactly on the stage's ground line.</summary>
        private void AlignGround(float stageGround)
        {
            if (_backdrop == _stage) return;
            Rect window = _backdrop.worldBound;
            if (float.IsNaN(window.height) || window.height <= 0) return;
            float line = (_stage.worldBound.y + stageGround - window.y) / window.height;
            foreach (Scenery scenery in new[] { _scenery, _incoming })
                if (Mathf.Abs(scenery.GroundLine - line) > 0.001f) scenery.GroundLine = line;
        }

        private void FillDetails(ShopItem item)
        {
            _details.Clear();
            Color rarity = RarityColour(item.Figure.Rarity);
            var badge = UiFactory.Heading($"{item.Figure.Rarity.ToString().ToUpperInvariant()}  ·  {Kind(item)}", 12, rarity);
            badge.name = $"shop-{item.Id}";
            _details.Add(badge);
            var figureName = UiFactory.Heading(item.Figure.Name, 32, RonrikuTheme.Text);
            figureName.style.marginTop = 4;
            _details.Add(figureName);
            var stats = UiFactory.Label(
                $"{item.Figure.FilledCount} VOXELS  ·  {item.Figure.Height} BLOCKS TALL{(item.Figure.Glows ? "  ·  GLOWS" : string.Empty)}",
                12, RonrikuTheme.Text);
            stats.style.marginTop = 4;
            _details.Add(stats);
            var lore = UiFactory.Paragraph(Lore[(int)(item.Seed % (ulong)Lore.Length)], 13, RonrikuTheme.Muted);
            lore.style.marginTop = 8;
            _details.Add(lore);
            _details.Add(UiFactory.Spacer());
            _details.Add(BuyButton(item));
        }

        private static string Kind(ShopItem item)
        {
            int s = item.Figure.Body.Size;
            string set = item.Figure is ForgeFigure forged && forged.Set is ForgeSet theme
                ? $"  ·  {theme.ToString().ToUpperInvariant()} SET" : string.Empty;
            return $"{s}×{s}{set}  ·  {Scenery.Name(Scenery.ForSeed(item.Seed))}";
        }

        // ---------------------------------------------------------------- controls

        private VisualElement BuildThumbnails()
        {
            var strip = UiFactory.Row();
            strip.name = "shop-thumbs";
            strip.style.height = 64;
            strip.style.marginTop = 8;
            strip.style.marginBottom = 8;
            strip.style.paddingLeft = strip.style.paddingRight = RonrikuTheme.Gutter;
            strip.style.flexShrink = 0;
            strip.style.alignItems = Align.Stretch;
            for (int i = 0; i < _shelf.Count; i++)
            {
                int target = i;
                var thumb = new VisualElement { name = $"shop-thumb-{i}" };
                thumb.style.flexGrow = 1;
                thumb.style.flexBasis = 0;
                thumb.style.marginLeft = i == 0 ? 0 : 4;
                thumb.style.alignItems = Align.Center;
                thumb.style.justifyContent = Justify.Center;
                var figure = new VoxelView(_shelf[i].Figure, 48, 0f, false);
                figure.style.width = figure.style.height = 48;
                thumb.Add(figure);
                thumb.RegisterCallback<ClickEvent>(_ => GoTo(target));
                UiFactory.Pressable(thumb);
                _thumbs.Add(thumb);
                strip.Add(thumb);
            }
            return strip;
        }

        private Button Arrow(string glyph, int step)
        {
            var arrow = UiFactory.FlatButton(glyph, () => GoTo(_index + step));
            arrow.name = step < 0 ? "shop-prev" : "shop-next";
            // A tall strip down each side of the figure's space, easy to hit with a thumb.
            arrow.style.position = Position.Absolute;
            arrow.style.top = HeaderHeight + 8;
            arrow.style.height = Length.Percent(GroundLine * 100f);
            arrow.RegisterCallback<GeometryChangedEvent>(_ =>
            {
                float room = _stage.resolvedStyle.height * GroundLine - HeaderHeight - 16;
                if (room > 0) arrow.style.height = room;
            });
            if (step < 0) arrow.style.left = 8;
            else arrow.style.right = 8;
            arrow.style.width = arrow.style.minWidth = 48;
            arrow.style.paddingLeft = arrow.style.paddingRight = 0;
            arrow.style.fontSize = 22;
            arrow.style.unityFontDefinition = RonrikuTheme.DisplayBold;
            arrow.style.backgroundColor = RonrikuTheme.WithAlpha(RonrikuTheme.Background, 0.45f);
            return arrow;
        }

        /// <summary>
        /// Moves to a figure. The offset keeps where things were on screen, so the new figure carries on from its spot and
        /// the old scenery fades out behind it.
        /// </summary>
        private void GoTo(int target)
        {
            if (target < 0 || target >= _shelf.Count) return;
            float width = _stage.resolvedStyle.width;
            int direction = Math.Sign(target - _index);
            float from = _offset;
            if (direction != 0)
            {
                Feedback.Move();
                if (!float.IsNaN(width)) from += direction * width;
            }
            _offset = from;
            Show(target);
            Settle(from);
        }

        private void Settle(float from)
        {
            _settle?.Pause();
            if (MotionSettings.ReducedMotion || float.IsNaN(from) || Mathf.Approximately(from, 0f))
            {
                _offset = 0;
                Place();
                return;
            }
            float start = Time.realtimeSinceStartup;
            _settle = schedule.Execute(() =>
            {
                float t = Mathf.Clamp01((Time.realtimeSinceStartup - start) / SettleSeconds);
                _offset = from * (1f - t) * (1f - t) * (1f - t);
                Place();
                if (t >= 1f) _settle.Pause();
            }).Every(16);
        }

        // ---------------------------------------------------------------- swipe

        private void OnDown(PointerDownEvent e)
        {
            if (_dragging) return;
            _settle?.Pause();
            _pointer = e.pointerId;
            _pointerStart = e.position;
            _pointerStartTime = Time.realtimeSinceStartup;
        }

        private void OnMove(PointerMoveEvent e)
        {
            if (e.pointerId != _pointer) return;
            // A mouse released outside the stage never sends PointerUp here.
            if (e.pointerType == UnityEngine.UIElements.PointerType.mouse && e.pressedButtons == 0)
            {
                Cancel(e.pointerId);
                return;
            }
            float dx = e.position.x - _pointerStart.x;
            if (!_dragging)
            {
                if (Mathf.Abs(dx) < DragSlop || Mathf.Abs(dx) < Mathf.Abs(e.position.y - _pointerStart.y)) return;
                _dragging = true;
                // Taking the capture cancels a click on whatever button the swipe started on.
                _stage.CapturePointer(e.pointerId);
            }
            bool atEnd = dx > 0 && _index == 0 || dx < 0 && _index == _shelf.Count - 1;
            _offset = atEnd ? dx * 0.25f : dx;
            Place();
        }

        private void OnUp(PointerUpEvent e)
        {
            if (e.pointerId != _pointer) return;
            _pointer = -1;
            if (!_dragging)
            {
                // A tap on the figure makes it hop.
                if (e.localPosition.y < _stage.resolvedStyle.height * GroundLine && e.localPosition.y > HeaderHeight &&
                    _figures.TryGetValue(_index, out VoxelView figure)) figure.Hop();
                Settle(_offset);
                return;
            }
            _dragging = false;
            _stage.ReleasePointer(e.pointerId);
            float dx = e.position.x - _pointerStart.x;
            float seconds = Mathf.Max(0.01f, Time.realtimeSinceStartup - _pointerStartTime);
            // A quarter of the stage, or a quick flick.
            bool commit = Mathf.Abs(dx) > _stage.resolvedStyle.width * 0.25f || Mathf.Abs(dx) > 32f && Mathf.Abs(dx) / seconds > 500f;
            int target = commit ? _index - Math.Sign(dx) : _index;
            if (target < 0 || target >= _shelf.Count || target == _index) Settle(_offset);
            else GoTo(target);
        }

        private void Cancel(int pointerId)
        {
            if (pointerId != _pointer) return;
            _pointer = -1;
            _dragging = false;
            if (_stage.HasPointerCapture(pointerId)) _stage.ReleasePointer(pointerId);
            Settle(_offset);
        }

        private void OnWheel(WheelEvent e)
        {
            float delta = Mathf.Abs(e.delta.x) > Mathf.Abs(e.delta.y) ? e.delta.x : e.delta.y;
            if (Mathf.Abs(delta) < 0.01f || _settle != null && _settle.isActive) return;
            GoTo(_index + (delta > 0 ? 1 : -1));
            e.StopPropagation();
        }

        // ---------------------------------------------------------------- buying

        private Button BuyButton(ShopItem item)
        {
            bool owned = _profile.figures.Exists(f => f.id == item.Id);
            Button buy;
            if (owned) buy = UiFactory.FlatButton("OWNED", null);
            else
            {
                buy = UiFactory.GlowButton(string.Empty, () => Purchase(item), RonrikuTheme.Pattern);
                var price = UiFactory.Row();
                price.style.justifyContent = Justify.Center;
                price.style.flexGrow = 1;
                price.pickingMode = PickingMode.Ignore;
                price.Add(new PixelIcon("shard", RonrikuTheme.Background, 18));
                var amount = UiFactory.Heading(item.PriceShards.ToString(), 20, RonrikuTheme.Background);
                amount.style.marginLeft = 8;
                price.Add(amount);
                buy.Add(price);
            }
            buy.name = "buy-button";
            buy.style.height = 56;
            buy.style.flexShrink = 0;
            buy.style.alignSelf = Align.Stretch;
            buy.SetEnabled(!owned);
            return buy;
        }

        private void Purchase(ShopItem item)
        {
            switch (_buy(item))
            {
                case PurchaseResult.Ok:
                    Feedback.Win();
                    Toast.Show(this, $"{item.Figure.Name} JOINED YOUR COLLECTION", RarityColour(item.Figure.Rarity));
                    if (_figures.TryGetValue(_index, out VoxelView figure)) figure.Hop();
                    FillDetails(_shelf[_index]);
                    break;
                case PurchaseResult.InsufficientShards:
                    Feedback.Error();
                    Toast.Show(this, "NOT ENOUGH SHARDS. CLEAR LEVELS AND DAILIES TO EARN MORE.", RonrikuTheme.Red);
                    break;
                default:
                    Feedback.Error();
                    break;
            }
        }

        public static Color RarityColour(FigureRarity rarity) => rarity switch
        {
            FigureRarity.Rare => RonrikuTheme.Rare,
            FigureRarity.Epic => RonrikuTheme.Epic,
            FigureRarity.Legendary => RonrikuTheme.Legendary,
            _ => RonrikuTheme.Common
        };
    }
}
