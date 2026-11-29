using System.Collections.Generic;
using NUnit.Framework;
using Ronriku.Domain.Figures;
using Ronriku.Domain.Player;
using Ronriku.Domain.Shop;

namespace Ronriku.Tests
{
    public sealed class ForgeTests
    {
        [Test]
        public void Characters_AreDeterministic_AndAreOrdinaryFiguresOfTheLargestTier()
        {
            for (ulong seed = 1; seed <= 300; seed++)
            {
                ForgeFigure a = ForgeGenerator.Generate(seed), b = ForgeGenerator.Generate(seed);
                Assert.That(b.Recipe, Is.EqualTo(a.Recipe));
                Assert.That(b.Encode(), Is.EqualTo(a.Encode()));
                Assert.That(a.Encode(), Does.StartWith("RF1.5."));
                Figure decoded = Figure.Decode(a.Encode());
                Assert.That(decoded.Encode(), Is.EqualTo(a.Encode()));
                Assert.That(a.Body.Size, Is.EqualTo(5));
                Assert.That(a.Height, Is.EqualTo(10));
            }
        }

        [Test]
        public void EveryCharacter_HasHeadTorsoAndFeet_LikeAGeneratedFigure()
        {
            for (ulong seed = 1; seed <= 500; seed++)
            {
                Figure f = ForgeGenerator.Generate(seed * 7).Body;
                bool top = false, bottom = false;
                for (int y = 0; y < 5; y++)
                for (int x = 0; x < 5; x++)
                {
                    top |= f.Get(x, y, 9) != 0;
                    bottom |= f.Get(x, y, 0) != 0;
                }
                Assert.That(top && bottom, Is.True, $"seed {seed * 7}");
            }
        }

        [Test]
        public void EveryRarityAppears_AndLegendaryMeansAHandPickedRecipe()
        {
            var rarities = new Dictionary<FigureRarity, int>();
            var parts = new HashSet<int>();
            for (ulong seed = 1; seed <= 4000; seed++)
            {
                ForgeFigure f = ForgeGenerator.Generate(seed * 31);
                rarities[f.Rarity] = rarities.TryGetValue(f.Rarity, out int c) ? c + 1 : 1;
                Assert.That(f.Rarity == FigureRarity.Legendary, Is.EqualTo(f.IsLegend));
                foreach (int id in f.Parts) parts.Add(id);
                if (f.IsLegend) continue;
                foreach (ForgeSlot slot in System.Enum.GetValues(typeof(ForgeSlot)))
                    Assert.That(f.Part(slot)?.Set, Is.Not.EqualTo(ForgeSet.Legend), "signature part outside its legend");
            }
            Assert.That(rarities[FigureRarity.Common], Is.GreaterThan(rarities[FigureRarity.Rare]));
            Assert.That(rarities[FigureRarity.Rare], Is.GreaterThan(rarities[FigureRarity.Epic]));
            Assert.That(rarities[FigureRarity.Epic], Is.GreaterThan(rarities[FigureRarity.Legendary]));
            foreach (ForgePart part in ForgeCatalog.Parts) Assert.That(parts.Contains(part.Id), Is.True, part.Name);
        }

        [Test]
        public void Shelf_SellsForgedCharactersFromTheSetDay_AndBuildsThemBackFromTheSeed()
        {
            foreach (ShopItem item in ShopCatalogue.ForDay(ShopCatalogue.ForgeFirstDay - 1))
                Assert.That(item.Figure, Is.InstanceOf<Figure>());
            IReadOnlyList<ShopItem> shelf = ShopCatalogue.ForDay(ShopCatalogue.ForgeFirstDay);
            Assert.That(shelf[0].Size, Is.EqualTo(3));
            Assert.That(shelf[1].Size, Is.EqualTo(4));
            for (int i = 2; i < shelf.Count; i++) Assert.That(shelf[i].Figure, Is.InstanceOf<ForgeFigure>());

            var profile = PlayerProfile.CreateNew("forgebuyer");
            profile.shards = shelf[2].PriceShards;
            Assert.That(ShopCatalogue.Buy(profile, shelf[2]), Is.EqualTo(PurchaseResult.Ok));
            Character built = ShopCatalogue.Build(profile.figures[profile.figures.Count - 1]);
            Assert.That(built.Encode(), Is.EqualTo(shelf[2].Figure.Encode()));
            Assert.That(built.Name, Is.EqualTo(shelf[2].Figure.Name));
        }
    }
}
