using UnityEngine;
using UnityEngine.UIElements;

namespace Ronriku.Presentation.Components
{
    /// <summary>
    /// World-themed pixel decoration around a map level button: lab brackets and cubes, prism crystals, ember flames,
    /// grove leaves, frost snow and icicles. Bosses get a fuller version. Locked levels show it dimmed.
    /// </summary>
    public sealed class NodeOrnament : VisualElement
    {
        private const float Px = PixelPaint.Px;
        /// <summary>How far the decoration reaches outside the button on every side.</summary>
        public const float Margin = 12f;

        private readonly int _world;
        private readonly bool _boss;
        private readonly float _alpha;

        public NodeOrnament(int world, bool boss, bool unlocked, float size)
        {
            _world = world % 5;
            _boss = boss;
            _alpha = unlocked ? 1f : 0.4f;
            pickingMode = PickingMode.Ignore;
            style.position = Position.Absolute;
            style.left = style.top = -Margin - 2f;
            style.width = style.height = size + Margin * 2f;
            generateVisualContent += Draw;
        }

        private Color C(Color c, float a = 1f) => RonrikuTheme.WithAlpha(c, a * _alpha);

        private void Draw(MeshGenerationContext ctx)
        {
            float s = contentRect.width;
            if (s <= 0) return;
            var p = new PixelPaint(ctx.painter2D);
            Palette palette = RonrikuTheme.Worlds[_world];
            float lo = Margin - Px, hi = s - Margin;
            switch (_world)
            {
                case 0: Lab(p, s, lo, hi, palette); break;
                case 1: Prism(p, s, lo, hi, palette); break;
                case 2: Ember(p, s, lo, hi, palette); break;
                case 3: Grove(p, s, lo, hi, palette); break;
                default: Frost(p, s, lo, hi, palette); break;
            }
        }

        /// <summary>Corner brackets, a glowing base strip and, for bosses, cubes on the corners.</summary>
        private void Lab(PixelPaint p, float s, float lo, float hi, Palette pal)
        {
            foreach (float x in new[] { lo - Px, hi })
                foreach (float y in new[] { lo - Px, hi })
                {
                    p.Rect(x, y, Px, Px * 3 * (y < s / 2 ? 1 : -1) + (y < s / 2 ? 0 : Px), C(pal.Accent, 0.9f));
                    p.Rect(x + (x < s / 2 ? 0 : -Px * 2), y, Px * 3, Px, C(pal.Accent, 0.9f));
                }
            p.Rect(s * 0.5f - Px * 3, hi + Px, Px * 6, Px, C(pal.Accent2));
            p.Rect(s * 0.5f - Px * 2, hi + Px * 2, Px * 4, Px, C(pal.Accent, 0.6f));
            if (!_boss) return;
            foreach (float x in new[] { 0f, s - Px * 3 })
            {
                p.Rect(x, 0, Px * 2, Px * 2, C(RonrikuTheme.Yellow));
                p.Rect(x + Px * 2, Px, Px, Px * 2, C(Color.Lerp(RonrikuTheme.Yellow, Color.black, 0.35f)));
            }
        }

        /// <summary>Crystal shards rising from the corners.</summary>
        private void Prism(PixelPaint p, float s, float lo, float hi, Palette pal)
        {
            float tall = _boss ? Px * 6 : Px * 4;
            foreach (float x in new[] { lo, hi })
            {
                p.ShadedSteps(x, hi + Px * 2, Px * 2, tall, C(pal.Accent, 0.9f), C(pal.Accent2, 0.9f));
                p.ShadedSteps(x + (x < s / 2 ? -Px * 2 : Px * 2), hi + Px * 2, Px, tall * 0.6f, C(pal.Accent, 0.7f), C(pal.Accent2, 0.7f));
            }
            p.Dot(s * 0.5f, lo - Px, C(Color.white, 0.8f));
            if (_boss) p.ShadedSteps(s * 0.5f, lo + Px, Px * 2, Px * 4, C(pal.Accent), C(pal.Accent2));
        }

        /// <summary>Flames licking up the sides and embers above.</summary>
        private void Ember(PixelPaint p, float s, float lo, float hi, Palette pal)
        {
            int count = _boss ? 4 : 3;
            for (int i = 0; i < count; i++)
            {
                float x = lo + (hi - lo) * i / (count - 1f);
                float h = Px * (2 + (i % 2));
                p.Rect(x, hi + Px * 2 - h, Px * 2, h, C(pal.Accent2, 0.9f));
                p.Dot(x, hi + Px * 2 - h - Px, C(pal.Accent));
                p.Dot(x + Px, hi + Px * 2 - h - Px * 2, C(RonrikuTheme.Gold, 0.9f));
            }
            p.Dot(lo, lo, C(pal.Accent, 0.7f));
            p.Dot(hi, lo + Px, C(RonrikuTheme.Gold, 0.7f));
            if (_boss) foreach (float x in new[] { lo - Px, hi + Px }) p.Rect(x, s * 0.5f - Px * 2, Px, Px * 4, C(pal.Accent2, 0.8f));
        }

        /// <summary>Leaves on the corners and a vine along the base, with a flower.</summary>
        private void Grove(PixelPaint p, float s, float lo, float hi, Palette pal)
        {
            foreach (float x in new[] { lo - Px, hi })
                foreach (float y in new[] { lo - Px, hi })
                {
                    p.Rect(x, y, Px * 2, Px, C(pal.Accent2));
                    p.Rect(x, y, Px, Px * 2, C(pal.Accent2));
                    p.Dot(x + (x < s / 2 ? Px : 0), y + (y < s / 2 ? Px : 0), C(pal.Accent));
                }
            for (float x = lo + Px * 2; x < hi - Px; x += Px * 2) p.Dot(x, hi + Px + ((int)(x / Px) % 4 == 0 ? Px : 0), C(pal.Accent2, 0.9f));
            p.Dot(s * 0.5f, hi + Px * 2, C(RonrikuTheme.Yellow));
            if (_boss) p.Pine(s * 0.5f, lo, Px * 4, C(pal.Accent2), C(pal.Accent), C(RonrikuTheme.Hex("4A2E1A")));
        }

        /// <summary>A snow cap on top and icicles hanging below.</summary>
        private void Frost(PixelPaint p, float s, float lo, float hi, Palette pal)
        {
            Color snow = C(RonrikuTheme.Text, 0.95f);
            p.Rect(lo, lo - Px, hi - lo + Px, Px * 2, snow);
            p.Rect(lo + Px * 2, lo - Px * 2, Px * 3, Px, snow);
            p.Rect(hi - Px * 4, lo - Px * 2, Px * 2, Px, snow);
            int icicles = _boss ? 6 : 4;
            for (int i = 0; i < icicles; i++)
            {
                float x = lo + Px + (hi - lo - Px * 2) * i / (icicles - 1f);
                p.Rect(x, hi + Px, Px, Px * (1 + (i % 2)), C(pal.Accent, 0.85f));
            }
            if (_boss) foreach (float x in new[] { lo - Px, hi + Px }) p.Dot(x, s * 0.5f, C(Color.white, 0.8f));
        }
    }
}
