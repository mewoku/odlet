using System;
using UnityEngine;
using UnityEngine.UIElements;

namespace Ronriku.Presentation.Components
{
    /// <summary>
    /// The ground of an adventure world, drawn under the map path: floor texture and props that fit the world (lab floor
    /// and machines, prism crystals, ember rocks and lava, grove trees, frost pines and ice), placed by a fixed seed and
    /// kept clear of the level nodes. Colours come from the world's palette.
    /// </summary>
    public sealed class WorldBackdrop : VisualElement
    {
        private const float Px = PixelPaint.Px;
        private const float Clearance = 46f;

        private readonly int _world;
        private readonly Palette _palette;
        private Vector2[] _keepClear = Array.Empty<Vector2>();

        public WorldBackdrop(int world, Palette palette)
        {
            _world = world;
            _palette = palette;
            pickingMode = PickingMode.Ignore;
            generateVisualContent += Draw;
        }

        /// <summary>Points (the nodes) no prop may cover.</summary>
        public void KeepClear(Vector2[] points)
        {
            _keepClear = points;
            MarkDirtyRepaint();
        }

        private bool Free(float x, float y, float radius)
        {
            foreach (Vector2 point in _keepClear)
                if (Vector2.Distance(point, new Vector2(x, y)) < Clearance + radius) return false;
            return true;
        }

        private static Color Alpha(Color c, float a) => RonrikuTheme.WithAlpha(c, a);

        private void Draw(MeshGenerationContext ctx)
        {
            float w = contentRect.width, h = contentRect.height;
            if (w <= 0 || h <= 0) return;
            var p = new PixelPaint(ctx.painter2D);
            var rng = new System.Random(0x57 + _world * 104729);
            Color a1 = _palette.Accent, a2 = _palette.Accent2, amb = _palette.Ambient;

            // Ground patches: dithered clusters in the world's colours, so each world reads as its own place.
            for (int i = 0; i < (int)(h / 90f); i++)
            {
                float cx = (float)rng.NextDouble() * w, cy = (float)rng.NextDouble() * h;
                float rx = Px * (8 + rng.Next(10)), ry = rx * 0.45f;
                Color c = Alpha(i % 2 == 0 ? a2 : amb, 0.32f);
                for (float y = -ry; y <= ry; y += Px)
                {
                    float half = rx * Mathf.Sqrt(Mathf.Max(0f, 1f - y * y / (ry * ry)));
                    for (float x = -half; x <= half; x += Px)
                        if ((((int)((cx + x) / Px) + (int)((cy + y) / Px)) & 1) == 0 || Mathf.Abs(x) < half * 0.6f) p.Dot(cx + x, cy + y, c);
                }
            }
            // Floor texture: sparse pixels in the world's dark tone.
            for (int i = 0; i < (int)(w * h / 500f); i++)
                p.Dot((float)rng.NextDouble() * w, (float)rng.NextDouble() * h, Alpha(i % 3 == 0 ? a2 : amb, 0.4f));

            int props = Mathf.RoundToInt(h / 20f);
            for (int i = 0; i < props * 4 && props > 0; i++)
            {
                float x = Px * 4 + (float)rng.NextDouble() * (w - Px * 8), y = Px * 6 + (float)rng.NextDouble() * (h - Px * 8);
                float size = Px * (3 + rng.Next(4));
                if (!Free(x, y, size)) continue;
                props--;
                switch (_world % 5)
                {
                    case 0: LabProp(p, x, y, size, rng, a1, a2); break;
                    case 1: Crystal(p, x, y, size, rng, a1, a2); break;
                    case 2: EmberProp(p, x, y, size, rng, a1, a2); break;
                    case 3: GroveProp(p, x, y, size, rng, a1, a2); break;
                    default: FrostProp(p, x, y, size, rng, a1, a2); break;
                }
            }
        }

        private static void LabProp(PixelPaint p, float x, float y, float s, System.Random rng, Color a1, Color a2)
        {
            switch (rng.Next(3))
            {
                case 0: // floor tile with a glowing seam
                    p.Rect(x - s, y - s * 0.5f, s * 2, s, Alpha(a2, 0.35f));
                    p.Rect(x - s, y - s * 0.5f, s * 2, Px, Alpha(a1, 0.35f));
                    break;
                case 1: // cube, as on the puzzle board
                    Color c = rng.Next(2) == 0 ? RonrikuTheme.Yellow : a1;
                    p.Rect(x, y, Px * 3, Px * 3, Alpha(c, 0.8f));
                    p.Rect(x + Px * 3, y + Px, Px, Px * 3, Alpha(Color.Lerp(c, Color.black, 0.35f), 0.8f));
                    p.Rect(x + Px, y + Px * 3, Px * 3, Px, Alpha(Color.Lerp(c, Color.black, 0.2f), 0.8f));
                    break;
                default: // terminal
                    p.Rect(x, y, Px * 5, Px * 4, Alpha(a2, 0.7f));
                    p.Rect(x + Px, y + Px, Px * 3, Px * 2, Alpha(a1, 0.6f));
                    p.Rect(x + Px * 2, y + Px * 4, Px, Px * 2, Alpha(a2, 0.7f));
                    break;
            }
        }

        private static void Crystal(PixelPaint p, float x, float y, float s, System.Random rng, Color a1, Color a2)
        {
            p.ShadedSteps(x, y, s * 0.35f, s * 1.4f, Alpha(a1, 0.75f), Alpha(a2, 0.75f));
            p.ShadedSteps(x - s * 0.5f, y, s * 0.25f, s * 0.8f, Alpha(a1, 0.55f), Alpha(a2, 0.55f));
            if (rng.Next(2) == 0) p.Dot(x + s * 0.6f, y - s * 1.2f, Alpha(Color.white, 0.7f));
        }

        private static void EmberProp(PixelPaint p, float x, float y, float s, System.Random rng, Color a1, Color a2)
        {
            if (rng.Next(2) == 0)
            {
                p.Rect(x - s * 0.5f, y - s * 0.4f, s, s * 0.6f, Alpha(Color.Lerp(a2, Color.black, 0.55f), 0.9f)); // rock
                p.Rect(x - s * 0.5f, y - s * 0.4f, s * 0.5f, Px, Alpha(a2, 0.6f));
            }
            else
            {
                for (int i = 0; i < 4; i++) // lava crack
                    p.Dot(x + i * Px, y + (i % 2) * Px, Alpha(i % 2 == 0 ? a1 : a2, 0.8f));
                p.Dot(x + Px, y - Px * 2, Alpha(RonrikuTheme.Gold, 0.7f));
            }
        }

        private static void GroveProp(PixelPaint p, float x, float y, float s, System.Random rng, Color a1, Color a2)
        {
            switch (rng.Next(3))
            {
                case 0: p.Pine(x, y, s * 2.2f, Alpha(a2, 0.9f), Alpha(a1, 0.6f), RonrikuTheme.Hex("4A2E1A")); break;
                case 1: // bush
                    p.Rect(x - s * 0.5f, y - Px * 2, s, Px * 2, Alpha(a2, 0.85f));
                    p.Rect(x - s * 0.3f, y - Px * 3, s * 0.6f, Px, Alpha(a2, 0.85f));
                    p.Dot(x, y - Px * 3, Alpha(a1, 0.8f));
                    break;
                default: // flowers
                    p.Dot(x, y, Alpha(RonrikuTheme.Yellow, 0.8f));
                    p.Dot(x + Px * 2, y + Px, Alpha(RonrikuTheme.Pattern.Accent, 0.7f));
                    p.Dot(x + Px, y + Px * 2, Alpha(a1, 0.7f));
                    break;
            }
        }

        private static void FrostProp(PixelPaint p, float x, float y, float s, System.Random rng, Color a1, Color a2)
        {
            if (rng.Next(2) == 0)
                p.Pine(x, y, s * 2f, Alpha(Color.Lerp(a2, Color.black, 0.45f), 0.9f), Alpha(a1, 0.5f), Alpha(a2, 0.6f),
                    Alpha(RonrikuTheme.Text, 0.85f));
            else
            {
                p.Rect(x - s * 0.5f, y - s * 0.5f, s, s * 0.6f, Alpha(a1, 0.45f)); // ice block
                p.Rect(x - s * 0.5f, y - s * 0.5f, s, Px, Alpha(Color.white, 0.6f));
                p.Rect(x + s * 0.3f, y - s * 0.4f, Px, s * 0.4f, Alpha(a2, 0.5f));
            }
        }
    }
}
