using UnityEngine;
using UnityEngine.UIElements;

namespace Ronriku.Presentation.Components
{
    /// <summary>Backdrop kinds for <see cref="Scenery"/>.</summary>
    public enum SceneryKind { Forest, Castle, Frost, Lab, Dunes }

    /// <summary>
    /// A pixel diorama drawn behind a figure: a banded sky with stars, two or three depth layers of silhouettes, near props
    /// and a ground the figure stands on. Colours come from the game's palettes. Everything snaps to a 4 dp grid.
    /// </summary>
    public sealed class Scenery : VisualElement
    {
        private const float Px = PixelPaint.Px;
        private SceneryKind _kind;
        private Palette _palette;
        private float _groundLine = Ground;

        public Scenery(SceneryKind kind)
        {
            pickingMode = PickingMode.Ignore;
            Set(kind);
            generateVisualContent += Draw;
        }

        /// <summary>Default ground line as a fraction of the height, so callers can stand things on it.</summary>
        public const float Ground = 0.8f;

        public SceneryKind Kind => _kind;

        /// <summary>Overrides where the ground starts, as a fraction of the height.</summary>
        public float GroundLine
        {
            get => _groundLine;
            set
            {
                _groundLine = Mathf.Clamp01(value);
                MarkDirtyRepaint();
            }
        }

        public void Set(SceneryKind kind)
        {
            if (_kind == kind && _palette.Name != null) return;
            _kind = kind;
            _palette = kind switch
            {
                SceneryKind.Forest => RonrikuTheme.Forest,
                SceneryKind.Castle => RonrikuTheme.Pattern,
                SceneryKind.Frost => RonrikuTheme.Frost,
                SceneryKind.Lab => RonrikuTheme.Lab,
                _ => RonrikuTheme.Link
            };
            MarkDirtyRepaint();
        }

        public static SceneryKind ForSeed(ulong seed) => (SceneryKind)(int)(seed % 5UL);

        public static string Name(SceneryKind kind) => kind switch
        {
            SceneryKind.Forest => "PINE WOODS",
            SceneryKind.Castle => "OLD KEEP",
            SceneryKind.Frost => "FROST PEAKS",
            SceneryKind.Lab => "THE LAB",
            _ => "EMBER DUNES"
        };

        private static Color Mix(Color a, Color b, float t) => Color.Lerp(a, b, t);
        private static Color Alpha(Color c, float a) => RonrikuTheme.WithAlpha(c, a);

        private void Draw(MeshGenerationContext ctx)
        {
            float w = contentRect.width, h = contentRect.height;
            if (w <= 0 || h <= 0) return;
            var p = new PixelPaint(ctx.painter2D);
            float ground = PixelPaint.Snap(h * _groundLine);
            var rng = new System.Random((int)_kind * 7919 + 17);
            Color bg = RonrikuTheme.Background, amb = _palette.Ambient, a1 = _palette.Accent, a2 = _palette.Accent2;

            // Sky: eight bands from near black into the palette's ambient at the horizon, dithered where they meet.
            Color top = Mix(bg, amb, 0.25f), horizon = Mix(amb, a2, 0.4f);
            const int bands = 8;
            float band = ground / bands;
            for (int b = 0; b < bands; b++)
            {
                Color c = Mix(top, horizon, b / (bands - 1f));
                p.Rect(0, band * b, w, band + Px, c);
                if (b > 0) p.DitherRow(0, w, band * b - Px, c, b);
            }
            int stars = Mathf.RoundToInt(w * ground / 2400f);
            for (int i = 0; i < stars; i++)
                p.Dot((float)rng.NextDouble() * w, (float)rng.NextDouble() * ground * 0.55f, Alpha(Color.white, 0.12f + (float)rng.NextDouble() * 0.35f));

            Color far = Mix(amb, bg, 0.15f), mid = Mix(a2, bg, 0.55f), near = Mix(a2, bg, 0.3f);
            switch (_kind)
            {
                case SceneryKind.Forest: Forest(p, w, h, ground, rng, far, mid, near); break;
                case SceneryKind.Castle: Castle(p, w, h, ground, rng, far, mid, near); break;
                case SceneryKind.Frost: Frost(p, w, h, ground, rng, far, mid, near); break;
                case SceneryKind.Lab: Lab(p, w, h, ground, rng, far, mid, near); break;
                default: Dunes(p, w, h, ground, rng, far, mid, near); break;
            }

            // Ground: a lit edge, then a dithered floor that darkens downwards.
            Color floor = Mix(amb, bg, 0.4f);
            p.Rect(0, ground, w, h - ground, floor);
            p.Rect(0, ground, w, Px, Alpha(a1, 0.7f));
            p.Rect(0, ground + Px, w, Px, Alpha(a2, 0.5f));
            for (float y = ground + Px * 3; y < h; y += Px * 3)
            {
                float depth = (y - ground) / Mathf.Max(1f, h - ground);
                for (float x = ((int)(y / Px) % 2) * Px * 2; x < w; x += Px * 4)
                    p.Dot(x, y, Alpha(Color.black, 0.18f + 0.25f * depth));
            }
        }

        private void Forest(PixelPaint p, float w, float h, float g, System.Random rng, Color far, Color mid, Color near)
        {
            Color a1 = _palette.Accent, a2 = _palette.Accent2, trunk = RonrikuTheme.Hex("4A2E1A");
            p.Disc(w * 0.76f, g * 0.2f, Px * 6, Alpha(RonrikuTheme.Text, 0.85f));
            p.Disc(w * 0.76f + Px * 2, g * 0.2f - Px, Px * 2, Alpha(RonrikuTheme.Muted, 0.5f));
            p.Ridge(0, w, g * 0.62f, g * 0.16f, w * 0.7f, 0.1f, g, Mix(far, RonrikuTheme.Background, 0.2f));
            for (int i = 0; i < 14; i++)
            {
                float x = w * (i + 0.5f) / 14f + (float)rng.NextDouble() * Px * 3;
                p.Steps(x, g, w * 0.045f, g * (0.18f + 0.08f * (i % 3)), far);
            }
            for (int i = 0; i < 6; i++)
            {
                float x = w * (0.08f + i * 0.17f) + (float)rng.NextDouble() * Px * 4;
                p.Pine(x, g, g * (0.3f + 0.06f * (i % 2)), mid, Alpha(a2, 0.8f), trunk);
            }
            p.Pine(w * 0.06f, g + Px, g * 0.55f, near, a2, trunk);
            p.Pine(w * 0.95f, g + Px, g * 0.48f, near, a2, trunk);
            for (int i = 0; i < 12; i++) // fireflies
                p.Dot((float)rng.NextDouble() * w, g * (0.55f + 0.4f * (float)rng.NextDouble()), Alpha(a1, 0.5f + 0.5f * (float)rng.NextDouble()));
            for (float x = Px * 2; x < w; x += Px * (5 + rng.Next(5))) // grass tufts
            {
                p.Rect(x, g - Px * 2, Px, Px * 2, a2);
                p.Dot(x + Px, g - Px, a2);
            }
        }

        private void Castle(PixelPaint p, float w, float h, float g, System.Random rng, Color far, Color mid, Color near)
        {
            Color a1 = _palette.Accent, gold = RonrikuTheme.Gold, dark = Mix(near, RonrikuTheme.Background, 0.35f);
            p.Disc(w * 0.18f, g * 0.18f, Px * 5, Alpha(RonrikuTheme.Text, 0.8f));
            for (int i = 0; i < 4; i++) // cloud bands
                p.Rect(w * (0.1f + 0.22f * i), g * (0.12f + 0.07f * (i % 2)), w * 0.18f, Px * 2, Alpha(_palette.Ambient, 0.9f));
            p.Ridge(0, w, g * 0.72f, g * 0.1f, w * 0.55f, 0.3f, g, far);

            // Curtain wall with crenellations and a brick pattern.
            float wallTop = g - g * 0.22f;
            p.Rect(0, wallTop, w, g - wallTop, mid);
            for (float x = 0; x < w; x += Px * 4) p.Rect(x, wallTop - Px * 2, Px * 2, Px * 2, mid);
            for (float y = wallTop + Px * 2; y < g; y += Px * 3)
                for (float x = ((int)(y / Px) % 2) * Px * 3; x < w; x += Px * 6) p.Rect(x, y, Px * 3, Px, dark);

            // Keep in the middle, towers at the sides.
            float keepW = w * 0.3f, keepX = w * 0.5f - keepW * 0.5f, keepTop = g - g * 0.5f;
            p.Rect(keepX, keepTop, keepW, g - keepTop, near);
            for (float x = keepX; x < keepX + keepW; x += Px * 4) p.Rect(x, keepTop - Px * 2, Px * 2, Px * 2, near);
            for (int r = 0; r < 3; r++)
                for (int c = 0; c < 3; c++)
                    p.Rect(keepX + keepW * (0.2f + 0.25f * c), keepTop + g * (0.06f + 0.11f * r), Px * 2, Px * 3,
                        rng.NextDouble() < 0.7 ? gold : dark);
            p.Rect(w * 0.5f - Px * 3, g - Px * 7, Px * 6, Px * 7, RonrikuTheme.Background);
            p.Rect(w * 0.5f - Px * 2, g - Px * 8, Px * 4, Px, RonrikuTheme.Background);
            p.Rect(w * 0.5f, keepTop - Px * 12, Px, Px * 10, dark);
            p.Rect(w * 0.5f + Px, keepTop - Px * 12, Px * 5, Px * 3, a1);
            foreach (float tx in new[] { 0.12f, 0.88f })
            {
                float cx = w * tx, tw = w * 0.13f, top = g - g * 0.42f;
                p.Rect(cx - tw * 0.5f, top, tw, g - top, near);
                p.ShadedSteps(cx, top, tw * 0.6f, g * 0.16f, Mix(a1, RonrikuTheme.Background, 0.35f), Mix(a1, RonrikuTheme.Background, 0.6f));
                p.Rect(cx - Px, top + g * 0.08f, Px * 2, Px * 3, gold);
                p.Rect(cx - Px, top + g * 0.2f, Px * 2, Px * 3, gold);
            }
            foreach (float tx in new[] { 0.3f, 0.7f }) // torches
            {
                p.Rect(w * tx, wallTop + Px * 3, Px, Px * 2, dark);
                p.Dot(w * tx, wallTop + Px * 2, gold);
                p.Dot(w * tx, wallTop + Px, Alpha(RonrikuTheme.Red, 0.9f));
            }
        }

        private void Frost(PixelPaint p, float w, float h, float g, System.Random rng, Color far, Color mid, Color near)
        {
            Color a1 = _palette.Accent, a2 = _palette.Accent2, snow = Alpha(RonrikuTheme.Text, 0.9f);
            foreach (var (cx, hw, ht) in new[] { (0.2f, 0.32f, 0.42f), (0.7f, 0.38f, 0.5f), (1.02f, 0.25f, 0.34f) })
            {
                p.ShadedSteps(w * cx, g, w * hw, g * ht, far, Mix(far, RonrikuTheme.Background, 0.35f));
                p.Steps(w * cx, g - g * ht + g * ht * 0.28f, w * hw * 0.28f, g * ht * 0.28f, snow);
            }
            p.Ridge(0, w, g * 0.88f, g * 0.06f, w * 0.4f, 0.6f, g, mid);
            for (int i = 0; i < 7; i++)
                p.Pine(w * (0.06f + i * 0.15f) + (float)rng.NextDouble() * Px * 3, g, g * (0.2f + 0.05f * (i % 3)), near,
                    Alpha(a1, 0.6f), Mix(near, RonrikuTheme.Background, 0.4f), snow);
            for (int i = 0; i < 40; i++)
                p.Dot((float)rng.NextDouble() * w, (float)rng.NextDouble() * g, Alpha(Color.white, 0.25f + 0.4f * (float)rng.NextDouble()));
            for (float x = 0; x < w; x += Px * (8 + rng.Next(6))) // drifts
                p.Rect(x, g - Px, Px * (3 + rng.Next(4)), Px, snow);
        }

        private void Lab(PixelPaint p, float w, float h, float g, System.Random rng, Color far, Color mid, Color near)
        {
            Color a1 = _palette.Accent, a2 = _palette.Accent2, yellow = RonrikuTheme.Yellow;
            float wallTop = g * 0.3f;
            p.Rect(0, wallTop, w, g - wallTop, Mix(far, RonrikuTheme.Background, 0.2f));
            for (float x = 0; x < w; x += w / 6f) p.Rect(x, wallTop, Px, g - wallTop, Alpha(a2, 0.35f));
            for (float y = wallTop; y < g; y += g * 0.14f) p.Rect(0, y, w, Px, Alpha(a2, 0.25f));
            p.Rect(0, wallTop - Px * 3, w, Px * 3, mid); // pipe
            for (float x = Px * 4; x < w; x += Px * 14) p.Rect(x, wallTop - Px * 4, Px * 2, Px * 5, near);

            // Two screens with glowing lines.
            foreach (float sx in new[] { 0.08f, 0.62f })
            {
                float x = w * sx, y = wallTop + g * 0.08f, sw = w * 0.3f, sh = g * 0.2f;
                p.Rect(x, y, sw, sh, near);
                p.Rect(x + Px, y + Px, sw - Px * 2, sh - Px * 2, RonrikuTheme.Background);
                for (float ly = y + Px * 3; ly < y + sh - Px * 2; ly += Px * 2)
                    p.Rect(x + Px * 3, ly, (sw - Px * 6) * (0.3f + 0.7f * (float)rng.NextDouble()), Px, Alpha(a1, 0.55f));
            }
            // Tanks with liquid and bubbles.
            foreach (float tx in new[] { 0.06f, 0.86f })
            {
                float x = w * tx, tw = w * 0.1f, top = g - g * 0.36f;
                p.Rect(x, top, tw, g - top, Alpha(a2, 0.5f));
                p.Rect(x + Px, top + g * 0.1f, tw - Px * 2, g - top - g * 0.1f - Px, Alpha(a1, 0.45f));
                p.Rect(x - Px, top - Px * 2, tw + Px * 2, Px * 2, near);
                for (int b = 0; b < 4; b++) p.Dot(x + Px * (1 + b % 2 * 2), top + g * (0.14f + 0.05f * b), Alpha(Color.white, 0.6f));
            }
            // Floating cubes, lit top and shaded side, like the board.
            foreach (var (cx, cy, c) in new[] { (0.24f, 0.2f, yellow), (0.74f, 0.24f, a1), (0.5f, 0.12f, yellow) })
            {
                float x = w * cx, y = g * cy;
                p.Rect(x, y, Px * 3, Px * 3, c);
                p.Rect(x + Px * 3, y + Px, Px, Px * 3, Mix(c, Color.black, 0.3f));
                p.Rect(x + Px, y + Px * 3, Px * 3, Px, Mix(c, Color.black, 0.2f));
            }
        }

        private void Dunes(PixelPaint p, float w, float h, float g, System.Random rng, Color far, Color mid, Color near)
        {
            Color a1 = _palette.Accent, a2 = _palette.Accent2, sky = Mix(_palette.Ambient, a2, 0.3f);
            float sunY = g * 0.42f, sunR = Px * 12;
            p.Disc(w * 0.62f, sunY, sunR, Alpha(a1, 0.95f));
            for (float y = sunY; y < sunY + sunR; y += Px * 3) p.Rect(w * 0.62f - sunR, y, sunR * 2, Px, sky); // retro bands
            p.Ridge(0, w, g * 0.66f, g * 0.1f, w * 0.9f, 0.2f, g, Mix(far, a2, 0.15f));
            p.ShadedSteps(w * 0.22f, g * 0.86f, w * 0.14f, g * 0.2f, Mix(a2, RonrikuTheme.Background, 0.4f), Mix(a2, RonrikuTheme.Background, 0.6f));
            p.Ridge(0, w, g * 0.82f, g * 0.08f, w * 0.6f, 0.65f, g, mid);
            foreach (var (px, ph) in new[] { (0.74f, 0.22f), (0.82f, 0.14f), (0.9f, 0.26f) }) // ruins
            {
                float x = w * px;
                p.Rect(x, g - g * ph, Px * 3, g * ph, near);
                p.Rect(x - Px, g - g * ph, Px * 5, Px, Mix(near, a1, 0.25f));
            }
            p.Ridge(0, w, g * 0.94f, g * 0.05f, w * 0.45f, 0.1f, g, near);
            foreach (float cx in new[] { 0.1f, 0.4f }) // cacti
            {
                float x = w * cx, ch = Px * (8 + rng.Next(4));
                p.Rect(x, g - ch, Px * 2, ch, RonrikuTheme.Forest.Accent2);
                p.Rect(x - Px * 2, g - ch * 0.6f, Px * 2, Px, RonrikuTheme.Forest.Accent2);
                p.Rect(x - Px * 2, g - ch * 0.8f, Px, Px * 2, RonrikuTheme.Forest.Accent2);
                p.Rect(x + Px * 2, g - ch * 0.5f, Px * 2, Px, RonrikuTheme.Forest.Accent2);
                p.Rect(x + Px * 3, g - ch * 0.7f, Px, Px * 2, RonrikuTheme.Forest.Accent2);
            }
        }
    }
}
