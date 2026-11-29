namespace Ronriku.Domain.Figures
{
    /// <summary>
    /// Anything a player can own and see: a generated voxel figure (<see cref="Figure"/>) or a character assembled
    /// from drawn parts (<see cref="ForgeFigure"/>). Both are the same kind of figure: S × S × 2S voxels, 15 colours.
    /// </summary>
    public abstract class Character
    {
        public string Name { get; }
        public FigureRarity Rarity { get; }

        protected Character(string name, FigureRarity rarity)
        {
            Name = name ?? string.Empty;
            Rarity = rarity;
        }

        public abstract int Height { get; }
        public abstract int FilledCount { get; }
        public abstract bool Glows { get; }

        /// <summary>The voxel figure itself (S × S × 2S, 15 colours) that is drawn and stored.</summary>
        public abstract Figure Body { get; }

        /// <summary>The portable form the server stores and the website renders (RF1).</summary>
        public abstract string Encode();
    }
}
