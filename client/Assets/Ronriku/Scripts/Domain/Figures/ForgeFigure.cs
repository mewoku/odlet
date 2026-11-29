using System;
using System.Collections.Generic;

namespace Ronriku.Domain.Figures
{
    /// <summary>
    /// A character assembled from catalogue parts: the base figure every generated figure starts from (same silhouette,
    /// same palette roles), repainted by its parts. The result is an ordinary 5 × 5 × 10 <see cref="Figure"/>, stored,
    /// encoded (RF1) and drawn exactly like every other figure.
    /// The TypeScript port must match.
    /// </summary>
    public sealed class ForgeFigure : Character
    {
        /// <summary>Back to front: where two parts share a voxel the later one wins.</summary>
        private static readonly ForgeSlot[] PaintOrder =
        {
            ForgeSlot.Legs, ForgeSlot.Torso, ForgeSlot.Arms, ForgeSlot.Back, ForgeSlot.Face, ForgeSlot.Hair, ForgeSlot.Headwear
        };

        private readonly int[] _traits;
        private readonly int[] _parts;
        private Figure _body;

        /// <param name="traits">Indices into the generator tables: skin, outfit, accent, hair, pants, shoes, glow colour.</param>
        /// <param name="parts">One part id per <see cref="ForgeSlot"/>, 0 for none.</param>
        public ForgeFigure(int[] traits, int[] parts, string name) : base(name, RarityOf(traits, parts))
        {
            if (traits.Length != 7 || parts.Length != ForgeCatalog.SlotCount) throw new ArgumentException("Bad recipe.");
            _traits = (int[])traits.Clone();
            _parts = (int[])parts.Clone();
        }

        public ForgePart Part(ForgeSlot slot) => ForgeCatalog.Find(_parts[(int)slot]);

        public IReadOnlyList<int> Traits => _traits;
        public IReadOnlyList<int> Parts => _parts;

        public bool IsLegend => LegendOf(_traits, _parts) != null;

        /// <summary>The themed set with at least four parts on this character, if any.</summary>
        public ForgeSet? Set
        {
            get
            {
                var (set, count) = LargestSet(_parts);
                return count >= 4 ? set : (ForgeSet?)null;
            }
        }

        /// <summary>Catalogue version, traits and part ids: what the character is made of.</summary>
        public string Recipe => $"F{ForgeCatalog.Version}.{string.Join("-", _traits)}.{string.Join("-", _parts)}";

        public override Figure Body => _body ??= Assemble();
        public override int Height => Body.Height;
        public override int FilledCount => Body.FilledCount;
        public override string Encode() => Body.Encode();

        public override bool Glows
        {
            get
            {
                foreach (byte v in Body.Voxels) if (v == FigureGenerator.Glow) return true;
                return false;
            }
        }

        private Figure Assemble()
        {
            const int s = ForgeCatalog.Size;
            uint[] palette = FigureGenerator.BuildPalette(FigureGenerator.Skins[_traits[0]], FigureGenerator.Outfits[_traits[1]],
                _traits[2], _traits[3], _traits[4], _traits[5], false, _traits[6]);
            byte[] voxels = Base();
            foreach (ForgeSlot slot in PaintOrder)
            {
                ForgePart part = Part(slot);
                if (part == null) continue;
                byte[] data = part.Voxels;
                for (int i = 0; i < data.Length; i += 4)
                    voxels[data[i] + s * (data[i + 1] + s * data[i + 2])] = data[i + 3];
            }
            return new Figure(s, palette, voxels, Name, Rarity, default);
        }

        /// <summary>The generator's 5 × 5 figure before any trait: legs, torso with sleeves and hands, head.</summary>
        private static byte[] Base()
        {
            const int s = ForgeCatalog.Size;
            var v = new byte[s * s * s * 2];
            for (int z = 0; z < 2 * s; z++)
            for (int y = 0; y < s; y++)
            for (int x = 0; x < s; x++)
            {
                bool corner = (x == 0 || x == s - 1) && (y == 0 || y == s - 1);
                byte value = 0;
                if (z < s - 2) value = y >= 1 && y <= s - 2 && x != s / 2 ? (z == 0 ? FigureGenerator.Shoes : FigureGenerator.Pants) : (byte)0;
                else if (z < 2 * s - 3)
                {
                    bool side = x == 0 || x == s - 1;
                    value = corner ? (byte)0 : side ? (z == s - 2 ? FigureGenerator.Skin : FigureGenerator.OutfitShade) : FigureGenerator.Outfit;
                }
                else if (!(z == 2 * s - 1 && corner)) value = FigureGenerator.Skin;
                v[x + s * (y + s * z)] = value;
            }
            return v;
        }

        // ---------------------------------------------------------------- rarity

        public const int RarePoints = 3, EpicPoints = 4;

        /// <summary>
        /// Legendary is exactly the hand-picked recipes. Everything else scores its parts' tiers plus a bonus for four (+1)
        /// or six (+3) parts of one set.
        /// </summary>
        private static FigureRarity RarityOf(int[] traits, int[] parts)
        {
            if (LegendOf(traits, parts) != null) return FigureRarity.Legendary;
            int points = 0;
            foreach (int id in parts) points += ForgeCatalog.Find(id)?.Tier ?? 0;
            int same = LargestSet(parts).count;
            points += same >= 6 ? 3 : same >= 4 ? 1 : 0;
            return points >= EpicPoints ? FigureRarity.Epic : points >= RarePoints ? FigureRarity.Rare : FigureRarity.Common;
        }

        private static ForgeLegend LegendOf(int[] traits, int[] parts)
        {
            foreach (ForgeLegend legend in ForgeCatalog.Legends)
            {
                bool same = true;
                for (int i = 0; i < parts.Length; i++) same &= parts[i] == legend.Parts[i];
                for (int i = 0; i < traits.Length; i++) same &= traits[i] == legend.Traits[i];
                if (same) return legend;
            }
            return null;
        }

        private static (ForgeSet set, int count) LargestSet(int[] parts)
        {
            var counts = new int[(int)ForgeSet.Legend];
            foreach (int id in parts)
            {
                ForgePart part = ForgeCatalog.Find(id);
                if (part != null && part.Set != ForgeSet.Legend) counts[(int)part.Set]++;
            }
            int best = 0;
            for (int i = 1; i < counts.Length; i++) if (counts[i] > counts[best]) best = i;
            return ((ForgeSet)best, counts[best]);
        }
    }
}
