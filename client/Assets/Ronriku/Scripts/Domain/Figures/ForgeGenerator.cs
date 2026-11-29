using System.Collections.Generic;

namespace Ronriku.Domain.Figures
{
    /// <summary>
    /// Generator version 2: rolls a forged character. Deterministic in the seed; the TypeScript port must follow this file
    /// exactly (same tables, same RNG call order).
    ///
    /// RNG: new DeterministicRandom(seed * 31 + 6 + 2000)   (unchecked ulong arithmetic)
    /// Call order: legend r(100); a legend then takes r(legends) and stops. Otherwise skin r(8), outfit r(16),
    /// accent r(12), hair r(10), pants r(6), shoes r(3), glow colour r(4), themed r(100), theme r(5); then for each slot
    /// in PickOrder presence r(100), fromTheme r(100), pick r(1000) (always all three); finally the name r(16) ×3.
    /// </summary>
    public static class ForgeGenerator
    {
        public const int Version = 2;
        /// <summary>Stored as the figure's tier next to the 3–5 of generator version 1. The figure itself is 5 × 5.</summary>
        public const int Tier = 6;

        public const int LegendChance = 4, ThemedChance = 40, FromThemeChance = 70;

        private static readonly ForgeSlot[] PickOrder =
        {
            ForgeSlot.Face, ForgeSlot.Hair, ForgeSlot.Headwear, ForgeSlot.Torso, ForgeSlot.Arms, ForgeSlot.Legs, ForgeSlot.Back
        };

        /// <summary>Percent chance a slot is filled, indexed by <see cref="ForgeSlot"/>.</summary>
        private static readonly int[] Presence = { 40, 100, 100, 100, 75, 45, 35 };

        public static ForgeFigure Generate(ulong seed)
        {
            var r = new DeterministicRandom(unchecked(seed * 31UL + Tier + 2000UL));
            if (r.NextInt(100) < LegendChance)
            {
                ForgeLegend legend = ForgeCatalog.Legends[r.NextInt(ForgeCatalog.Legends.Count)];
                return new ForgeFigure(legend.Traits, legend.Parts, legend.Name);
            }

            var traits = new[]
            {
                r.NextInt(8), r.NextInt(16), r.NextInt(12), r.NextInt(10), r.NextInt(6), r.NextInt(3), r.NextInt(4)
            };
            bool themed = r.NextInt(100) < ThemedChance;
            int theme = r.NextInt((int)ForgeSet.Legend);
            if (themed) traits[1] = ForgeCatalog.ThemeOutfits[theme];

            var parts = new int[ForgeCatalog.SlotCount];
            var pool = new List<ForgePart>();
            foreach (ForgeSlot slot in PickOrder)
            {
                int presence = r.NextInt(100), fromTheme = r.NextInt(100), pick = r.NextInt(1000);
                if (presence >= Presence[(int)slot]) continue;

                pool.Clear();
                if (themed && fromTheme < FromThemeChance)
                    foreach (ForgePart p in ForgeCatalog.Parts)
                        if (p.Slot == slot && (int)p.Set == theme) pool.Add(p);
                if (pool.Count == 0)
                    foreach (ForgePart p in ForgeCatalog.Parts)
                        if (p.Slot == slot && p.Set != ForgeSet.Legend) pool.Add(p);
                if (pool.Count == 0) continue;
                ForgePart part = pool[pick % pool.Count];

                bool buried = false;
                foreach (int other in parts) buried |= other != 0 && ForgeCatalog.Excluded(part.Id, other);
                if (!buried) parts[(int)slot] = part.Id;
            }

            string[] syllables = FigureGenerator.Syllables;
            string name = syllables[r.NextInt(16)] + syllables[r.NextInt(16)] + syllables[r.NextInt(16)];
            return new ForgeFigure(traits, parts, name);
        }
    }
}
