using System;
using System.Collections.Generic;
using Ronriku.Domain.Puzzles;
using Ronriku.Presentation.Accessibility;
using Ronriku.Presentation.Components;
using UnityEngine;
using UnityEngine.UIElements;

namespace Ronriku.Presentation.Screens
{
    public sealed class HomeViewModel
    {
        public string DisplayName;
        public int Level;
        public int Rating;
        public int DailyNumber;
        public int Streak;
        public bool CompletedToday;
        /// <summary>A Shadow puzzle from today's plan, played on the Daily screen.</summary>
        public SpatialPuzzleData Preview;
        public Func<TimeSpan> UntilReset;
    }

    /// <summary>DAILY tab: today's number and reset countdown, a Shadow puzzle playing itself, and BEGIN.</summary>
    public sealed class HomeScreen : VisualElement
    {
        private readonly HomeViewModel _model;
        private readonly Label _meta;

        public HomeScreen(HomeViewModel model, IHapticsService haptics, Action begin)
        {
            _model = model;
            name = "daily";
            style.flexGrow = 1;
            style.paddingLeft = style.paddingRight = RonrikuTheme.Gutter;
            style.paddingTop = style.paddingBottom = 16;

            var title = new PixelLabel("DAILY", RonrikuTheme.Frost.Accent, 8);
            title.style.height = 64;
            title.style.flexShrink = 0;
            Add(title);

            _meta = UiFactory.Heading(string.Empty, 18, RonrikuTheme.Text);
            _meta.name = "daily-meta";
            _meta.style.whiteSpace = WhiteSpace.Normal;
            _meta.style.marginTop = 8;
            _meta.style.flexShrink = 0;
            Add(_meta);

            var demo = new ShadowDemo(model.Preview);
            demo.style.flexGrow = 1;
            demo.style.flexBasis = 0;
            Add(demo);

            void Start() { haptics.Selection(); begin(); }
            var button = model.CompletedToday
                ? UiFactory.FlatButton("PLAY AGAIN", Start)
                : UiFactory.GlowButton("START TODAY'S RUN", Start, RonrikuTheme.Frost);
            button.name = "begin-button";
            button.style.height = 56;
            button.style.flexShrink = 0;
            Add(button);

            if (model.CompletedToday)
            {
                var note = UiFactory.Label("DONE TODAY  ·  REPLAYS ARE PRACTICE", 12, RonrikuTheme.Text);
                note.style.marginTop = 8;
                Add(note);
            }

            UpdateMeta();
            schedule.Execute(UpdateMeta).Every(1000);
        }

        private void UpdateMeta()
        {
            TimeSpan left = _model.UntilReset?.Invoke() ?? TimeSpan.Zero;
            string streak = _model.Streak > 0 ? $"\nSTREAK {_model.Streak}" : string.Empty;
            _meta.text = $"DAILY {_model.DailyNumber:000} // RESETS {(int)left.TotalHours:00}:{left.Minutes:00}:{left.Seconds:00}{streak}";
        }
    }
}
