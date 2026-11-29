using System.Collections.Generic;
using Ronriku.Domain.Puzzles;
using Ronriku.Presentation.Accessibility;
using UnityEngine;
using UnityEngine.UIElements;

namespace Ronriku.Presentation.Components
{
    /// <summary>
    /// The Daily's Shadow trial playing itself on the game's own board: the structure turns and tips, move by move, until
    /// its shadow covers the teal target tiles, holds, then starts over. With reduced motion it shows the solved board.
    /// </summary>
    public sealed class ShadowDemo : VisualElement
    {
        private const float MoveSeconds = 0.16f;
        private const long PauseMs = 650;
        private const long SolvedHoldMs = 1600;

        private readonly SpatialPuzzleData _data;
        private readonly IsometricBoardElement _board;
        private readonly IReadOnlyList<SpatialMove> _solution;
        private int _step;
        private int _orientation;
        private IVisualElementScheduledItem _tween;

        public ShadowDemo(SpatialPuzzleData data)
        {
            _data = data;
            name = "daily-demo";
            pickingMode = PickingMode.Ignore;
            _solution = SpatialPuzzleSolver.Solve(data);
            _orientation = data.StartOrientation;
            _board = new IsometricBoardElement(data.Cubes, _orientation, data.TargetShadow);
            _board.style.position = Position.Absolute;
            _board.style.left = _board.style.right = _board.style.top = _board.style.bottom = 0;
            Add(_board);
            if (MotionSettings.ReducedMotion)
            {
                foreach (SpatialMove move in _solution) _orientation = CubeOrientations.Apply(_orientation, move);
                _board.SetOrientation(_orientation);
                return;
            }
            schedule.Execute(Next).StartingIn(PauseMs);
        }

        private void Next()
        {
            if (_step >= _solution.Count)
            {
                // Solved: hold, then put the structure back where the trial starts.
                schedule.Execute(() =>
                {
                    Turn(_data.StartOrientation);
                    _step = 0;
                    schedule.Execute(Next).StartingIn(PauseMs * 2);
                }).StartingIn(SolvedHoldMs);
                return;
            }
            Turn(CubeOrientations.Apply(_orientation, _solution[_step++]));
            schedule.Execute(Next).StartingIn(PauseMs);
        }

        /// <summary>The same eased turn the Shadow trial uses.</summary>
        private void Turn(int to)
        {
            Quaternion from = IsometricBoardElement.ToQuaternion(_orientation), target = IsometricBoardElement.ToQuaternion(to);
            _orientation = to;
            float start = Time.realtimeSinceStartup;
            _tween?.Pause();
            _tween = schedule.Execute(() =>
            {
                float t = Mathf.Clamp01((Time.realtimeSinceStartup - start) / MoveSeconds);
                float eased = 1f - (1f - t) * (1f - t) * (1f - t);
                _board.SetDisplayRotation(Quaternion.Slerp(from, target, eased));
                if (t < 1f) return;
                _tween.Pause();
                _board.SetOrientation(to);
            }).Every(16);
        }
    }
}
