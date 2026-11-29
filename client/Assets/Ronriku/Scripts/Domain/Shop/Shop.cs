using System;
using System.Collections.Generic;
using Ronriku.Domain.Daily;
using Ronriku.Domain.Figures;
using Ronriku.Domain.Player;

namespace Ronriku.Domain.Shop
{
    public sealed class ShopItem
    {
        public string Id { get; }
        public ulong Seed { get; }
        public int Size { get; }
        public Character Figure { get; }
        /// <summary>Shard price.</summary>
        public int PriceShards { get; }

        public ShopItem(ulong seed, int size)
        {
            Seed = seed;
            Size = size;
            Id = $"fig-{seed}-{size}";
            Figure = size == ForgeGenerator.Tier
                ? (Character)ForgeGenerator.Generate(seed)
                : FigureGenerator.Generate(seed, size);
            PriceShards = Economy.FigurePrice(Figure.Rarity);
        }
    }

    public enum PurchaseResult { Ok, AlreadyOwned, InsufficientShards }

    /// <summary>
    /// Six figures rotate every UTC day; everyone sees the same shelf. Rules version 2 (from <see cref="ForgeFirstDay"/>)
    /// keeps one generated 3×3 and 4×4 and sells four forged 5×5 characters; earlier days are unchanged.
    /// </summary>
    public static class ShopCatalogue
    {
        public const int RulesVersion = 2;
        /// <summary>
        /// First UTC day with forged characters on the shelf (2026-11-29). Mirrored in @ronriku/core. Clients older
        /// than rules version 2 cannot buy from these days, so move it to the release date before shipping.
        /// </summary>
        public const int ForgeFirstDay = 90;
        public const int ShelfSize = 6;
        private static readonly int[] Sizes = { 3, 3, 4, 4, 5, 5 };
        private static readonly int[] ForgeSizes = { 3, 4, ForgeGenerator.Tier, ForgeGenerator.Tier, ForgeGenerator.Tier, ForgeGenerator.Tier };

        public static IReadOnlyList<ShopItem> ForDay(int day)
        {
            long daySeed = DailyPlan.Mix(DailyCalendar.Seed(day), 0x53484F50);
            var items = new List<ShopItem>(ShelfSize);
            for (int i = 0; i < ShelfSize; i++)
                items.Add(new ShopItem(unchecked((ulong)DailyPlan.Mix(daySeed, i)), (day >= ForgeFirstDay ? ForgeSizes : Sizes)[i]));
            return items;
        }

        public static PurchaseResult Buy(PlayerProfile profile, ShopItem item)
        {
            if (profile == null) throw new ArgumentNullException(nameof(profile));
            foreach (OwnedFigure f in profile.figures) if (f.id == item.Id) return PurchaseResult.AlreadyOwned;
            if (profile.shards < item.PriceShards) return PurchaseResult.InsufficientShards;
            profile.shards -= item.PriceShards;
            profile.figures.Add(new OwnedFigure { id = item.Id, seed = item.Seed.ToString(), size = item.Size, acquired = "shop" });
            return PurchaseResult.Ok;
        }

        public static Character Build(OwnedFigure owned)
        {
            ulong seed = ulong.TryParse(owned.seed, out ulong s) ? s : 1UL;
            return owned.size == ForgeGenerator.Tier ? ForgeGenerator.Generate(seed) : FigureGenerator.Generate(seed, owned.size);
        }
    }
}
