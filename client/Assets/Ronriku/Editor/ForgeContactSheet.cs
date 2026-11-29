using System.Collections.Generic;
using System.IO;
using Ronriku.Domain.Figures;
using Ronriku.Presentation.Components;
using Ronriku.Presentation.Voxels;
using UnityEditor;
using UnityEngine;

namespace Ronriku.Editor
{
    /// <summary>
    /// Renders figures to PNGs in artifacts/forge for review, with the same camera, shader, framing and pixel size as the
    /// game: generated figures beside forged ones, random rolls, the Legendaries and every part.
    /// Batch mode: -executeMethod Ronriku.Editor.ForgeContactSheet.Export (without -nographics).
    /// </summary>
    public static class ForgeContactSheet
    {
        private const int Pixels = 96;

        [MenuItem("RONRIKU/Forge Contact Sheet")]
        public static void Export()
        {
            string folder = Path.GetFullPath(Path.Combine(Application.dataPath, "../../artifacts/forge"));
            Directory.CreateDirectory(folder);

            var compare = new List<Character>();
            for (ulong seed = 1; seed <= 8; seed++) compare.Add(FigureGenerator.Generate(seed * 13, 5));
            for (ulong seed = 1; seed <= 8; seed++) compare.Add(ForgeGenerator.Generate(seed * 7919));
            Save(compare, 8, Path.Combine(folder, "generated-vs-forged.png"));

            var random = new List<Character>();
            for (ulong seed = 1; seed <= 48; seed++) random.Add(ForgeGenerator.Generate(seed * 104729));
            Save(random, 8, Path.Combine(folder, "random.png"));

            var legends = new List<Character>();
            foreach (ForgeLegend l in ForgeCatalog.Legends) legends.Add(new ForgeFigure(l.Traits, l.Parts, l.Name));
            Save(legends, 6, Path.Combine(folder, "legends.png"));

            // Each part alone on the base figure, in its set's outfit.
            var parts = new List<Character>();
            foreach (ForgePart part in ForgeCatalog.Parts)
            {
                var slots = new int[ForgeCatalog.SlotCount];
                slots[(int)part.Slot] = part.Id;
                int outfit = part.Set == ForgeSet.Legend ? 14 : ForgeCatalog.ThemeOutfits[(int)part.Set];
                parts.Add(new ForgeFigure(new[] { 1, outfit, 1, 1, 2, 1, 0 }, slots, part.Name));
            }
            Save(parts, 8, Path.Combine(folder, "parts.png"));
            Debug.Log($"RONRIKU_FORGE_SHEET_OK {folder}");
        }

        private static void Save(List<Character> shots, int columns, string path)
        {
            const int Tile = 192;
            int rows = (shots.Count + columns - 1) / columns;
            var sheet = new Texture2D(columns * Tile, rows * Tile, TextureFormat.RGBA32, false);
            var background = new Color32[sheet.width * sheet.height];
            for (int i = 0; i < background.Length; i++) background[i] = RonrikuTheme.Background2;
            sheet.SetPixels32(background);
            for (int i = 0; i < shots.Count; i++)
            {
                Color32[] pixels = Render(shots[i].Body);
                int left = i % columns * Tile, bottom = (rows - 1 - i / columns) * Tile;
                for (int y = 0; y < Tile; y++)
                for (int x = 0; x < Tile; x++)
                {
                    Color32 c = pixels[y * Pixels / Tile * Pixels + x * Pixels / Tile];
                    if (c.a > 0) sheet.SetPixel(left + x, bottom + y, c);
                }
            }
            sheet.Apply();
            File.WriteAllBytes(path, sheet.EncodeToPNG());
            Object.DestroyImmediate(sheet);
        }

        private static Color32[] Render(Figure figure)
        {
            var root = new GameObject("Forge") { hideFlags = HideFlags.HideAndDontSave, layer = VoxelView.Layer };
            root.transform.position = new Vector3(-10000f, 10000f, 0f);
            var model = new GameObject("Model") { layer = VoxelView.Layer };
            model.transform.SetParent(root.transform, false);
            model.transform.localRotation = Quaternion.Euler(0f, 35f, 0f);
            var material = new Material(Resources.Load<Shader>("Shaders/VoxelLit"));
            Mesh bounds = VoxelMeshBuilder.Build(figure);
            model.AddComponent<MeshFilter>().sharedMesh = bounds;
            model.AddComponent<MeshRenderer>().sharedMaterial = material;
            VoxelView.Frame(bounds.bounds, out Vector3 centre, out float size, out _);

            var camera = new GameObject("Camera") { layer = VoxelView.Layer }.AddComponent<Camera>();
            camera.transform.SetParent(root.transform, false);
            camera.orthographic = true;
            camera.clearFlags = CameraClearFlags.SolidColor;
            camera.backgroundColor = Color.clear;
            camera.cullingMask = 1 << VoxelView.Layer;
            camera.allowMSAA = false;
            camera.allowHDR = false;
            camera.enabled = false;
            camera.farClipPlane = 500f;
            camera.orthographicSize = size;
            camera.transform.rotation = Quaternion.Euler(VoxelView.Pitch, 0f, 0f);
            camera.transform.position = root.transform.position + centre - camera.transform.forward * (size * 4f + 10f);

            var target = new RenderTexture(Pixels, Pixels, 16, RenderTextureFormat.ARGB32) { filterMode = FilterMode.Point };
            camera.targetTexture = target;
            camera.Render();
            RenderTexture previous = RenderTexture.active;
            RenderTexture.active = target;
            var image = new Texture2D(Pixels, Pixels, TextureFormat.RGBA32, false);
            image.ReadPixels(new Rect(0, 0, Pixels, Pixels), 0, 0);
            image.Apply();
            RenderTexture.active = previous;
            Color32[] result = image.GetPixels32();

            camera.targetTexture = null;
            target.Release();
            foreach (Object temporary in new Object[] { target, image, material, bounds, root }) Object.DestroyImmediate(temporary);
            return result;
        }
    }
}
