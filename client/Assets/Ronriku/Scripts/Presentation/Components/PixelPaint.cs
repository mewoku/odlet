using UnityEngine;
using UnityEngine.UIElements;

namespace Ronriku.Presentation.Components
{
    /// <summary>
    /// Pixel-art drawing on a <see cref="Painter2D"/>: every shape snaps to a grid of <see cref="Px"/> dp so it reads as
    /// pixels. Shared by the shop scenery and the world map backdrops.
    /// </summary>
    public readonly struct PixelPaint
    {
        public const float Px = 4f;
        private readonly Painter2D _p;

        public PixelPaint(Painter2D painter) => _p = painter;

        public static float Snap(float v) => Mathf.Round(v / Px) * Px;

        public void Rect(float x, float y, float w, float h, Color c)
        {
            if (c.a <= 0f) return;
            x = Snap(x); y = Snap(y); w = Mathf.Max(Px, Snap(w)); h = Mathf.Max(Px, Snap(h));
            _p.fillColor = c;
            _p.BeginPath();
            _p.MoveTo(new Vector2(x, y));
            _p.LineTo(new Vector2(x + w, y));
            _p.LineTo(new Vector2(x + w, y + h));
            _p.LineTo(new Vector2(x, y + h));
            _p.ClosePath();
            _p.Fill();
        }

        public void Dot(float x, float y, Color c) => Rect(x, y, Px, Px, c);

        /// <summary>Stepped triangle (pine, peak, roof) from horizontal pixel rows, apex at the top.</summary>
        public void Steps(float cx, float baseY, float halfWidth, float height, Color c)
        {
            int rows = Mathf.Max(1, Mathf.RoundToInt(height / Px));
            for (int r = 0; r < rows; r++)
            {
                float w = halfWidth * (r + 1) / rows;
                Rect(cx - w, baseY - height + r * Px, w * 2, Px, c);
            }
        }

        /// <summary>A stepped triangle with its right half in a second colour, like a lit and a shaded side.</summary>
        public void ShadedSteps(float cx, float baseY, float halfWidth, float height, Color lit, Color shade)
        {
            int rows = Mathf.Max(1, Mathf.RoundToInt(height / Px));
            for (int r = 0; r < rows; r++)
            {
                float w = Mathf.Max(Px, halfWidth * (r + 1) / rows);
                Rect(cx - w, baseY - height + r * Px, w, Px, lit);
                Rect(cx, baseY - height + r * Px, w, Px, shade);
            }
        }

        public void Disc(float cx, float cy, float radius, Color c)
        {
            for (float y = -radius; y <= radius; y += Px)
            {
                float half = Mathf.Sqrt(Mathf.Max(0f, radius * radius - y * y));
                Rect(cx - half, cy + y, half * 2, Px, c);
            }
        }

        /// <summary>Fills from a wavy ridge down to <paramref name="bottom"/>, one pixel column at a time.</summary>
        public void Ridge(float x0, float x1, float baseY, float amplitude, float wavelength, float phase, float bottom, Color c)
        {
            for (float x = Snap(x0); x < x1; x += Px)
            {
                float top = baseY - amplitude * (0.5f + 0.5f * Mathf.Sin((x / wavelength + phase) * Mathf.PI * 2f));
                Rect(x, top, Px, bottom - top, c);
            }
        }

        /// <summary>A checkerboard row of pixels, used to blend one band into the next.</summary>
        public void DitherRow(float x0, float x1, float y, Color c, int phase = 0)
        {
            for (float x = Snap(x0); x < x1; x += Px * 2) Dot(x + (phase % 2) * Px, y, c);
        }

        /// <summary>A pine: stacked tiers, a trunk, optional snow on each tier and a lit left edge.</summary>
        public void Pine(float cx, float baseY, float height, Color body, Color edge, Color trunk, Color? snow = null)
        {
            float tier = height / 3f;
            Rect(cx - Px, baseY - Px * 2, Px * 2, Px * 2, trunk);
            for (int i = 0; i < 3; i++)
            {
                float bottom = baseY - Px * 2 - i * tier * 0.7f;
                float half = height * (0.32f - i * 0.07f);
                Steps(cx, bottom, half, tier, body);
                Rect(cx - half, bottom - Px, Px, Px, edge);
                if (snow.HasValue) Steps(cx, bottom - tier * 0.55f, half * 0.45f, tier * 0.45f, snow.Value);
            }
        }
    }
}
