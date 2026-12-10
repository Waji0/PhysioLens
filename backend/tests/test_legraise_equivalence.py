"""
NeuralStride 3D — Model-Safe Numerical Equivalence Gate (T0–T5)
===============================================================
Standalone verification script (exits non-zero on any failure).

Gates:
  T0: ONNX model input signature matches expected features/mask contract.
  T1: Direct ONNX session.run() forward pass vs predict_rep() (<= 1e-5 raw prob diff).
  T2: Per-rep predict_rep() vs batched predict_reps_batch() including degraded/empty ValueError slots.
  T3: Full-precision dict landmarks vs compact [x, y, z, v] landmarks (0 drift).
  T4: 7-decimal rounded compact landmarks (JS Math.round(n * 1e7) / 1e7) vs full-precision dict (<= 1e-4).
  T5: NeuralStrideAnalyzer.analyze_session() integration parity (dict vs 7-decimal compact) + replay duration check.
"""

import json
import math
import sys
from pathlib import Path

import numpy as np

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.neural_stride.legraise_classifier.classifier import (  # noqa: E402
    LegRaiseClassifier,
    _sigmoid,
)
from app.neural_stride.legraise_classifier.feature_extract import (  # noqa: E402
    extract_features,
)
from app.services.neural_stride_analyzer import NeuralStrideAnalyzer  # noqa: E402

FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures"
LANDMARK_DECIMALS = 7


def js_round(val: float, decimals: int = LANDMARK_DECIMALS) -> float:
    """Mirror JS Math.round(n * 1e7) / 1e7 (half-away-from-negative-infinity)."""
    scale = 10 ** decimals
    return math.floor(val * scale + 0.5) / scale


def to_compact_frame(dict_frame, round_decimals=None):
    out = []
    for lm in dict_frame:
        vals = [lm["x"], lm["y"], lm["z"], lm["visibility"]]
        if round_decimals is not None:
            vals = [js_round(v, round_decimals) for v in vals]
        out.append(vals)
    return out


def make_pose_frame(
    abduction_deg: float = 0.0,
    side: str = "RIGHT",
    knee_bend_deg: float = 0.0,
    visibility: float = 0.96,
    jitter: float = 0.0,
    rng: np.random.Generator | None = None,
):
    """Synthesize a biomechanically valid 33-landmark MediaPipe Pose frame for Side Leg Raise."""
    pts = [
        {"x": 0.5, "y": 0.15, "z": 0.0, "visibility": visibility}
        for _ in range(33)
    ]

    def set_lm(idx, x, y, z=0.0, vis=visibility):
        if rng is not None and jitter > 0:
            x += float(rng.normal(0.0, jitter))
            y += float(rng.normal(0.0, jitter))
            z += float(rng.normal(0.0, jitter * 0.5))
        pts[idx] = {"x": float(x), "y": float(y), "z": float(z), "visibility": float(vis)}

    # Upright torso facing camera
    set_lm(11, 0.42, 0.25, -0.02)  # LEFT_SHOULDER
    set_lm(12, 0.58, 0.25, -0.02)  # RIGHT_SHOULDER
    set_lm(13, 0.36, 0.38, -0.01)  # LEFT_ELBOW
    set_lm(14, 0.64, 0.38, -0.01)  # RIGHT_ELBOW
    set_lm(15, 0.33, 0.50, -0.01)  # LEFT_WRIST
    set_lm(16, 0.67, 0.50, -0.01)  # RIGHT_WRIST

    lhx, lhy = 0.45, 0.52
    rhx, rhy = 0.55, 0.52
    set_lm(23, lhx, lhy, 0.0)      # LEFT_HIP
    set_lm(24, rhx, rhy, 0.0)      # RIGHT_HIP

    thigh_len = 0.20
    shin_len = 0.20
    rad = math.radians(abduction_deg)
    bend_rad = math.radians(knee_bend_deg)

    def leg_coords(hx, hy, dir_sign, active):
        if not active:
            kx, ky = hx, hy + thigh_len
            ax, ay = hx, hy + thigh_len + shin_len
            fx, fy = ax + dir_sign * 0.02, ay + 0.02
            return (kx, ky), (ax, ay), (fx, fy)
        kx = hx + dir_sign * thigh_len * math.sin(rad)
        ky = hy + thigh_len * math.cos(rad)
        # Bend knee inward/downward by bend_rad
        shin_angle = max(0.0, rad - bend_rad)
        ax = kx + dir_sign * shin_len * math.sin(shin_angle)
        ay = ky + shin_len * math.cos(shin_angle)
        fx = ax + dir_sign * 0.02
        fy = ay + 0.02
        return (kx, ky), (ax, ay), (fx, fy)

    (lkx, lky), (lax, lay), (lfx, lfy) = leg_coords(lhx, lhy, -1.0, side == "LEFT")
    (rkx, rky), (rax, ray), (rfx, rfy) = leg_coords(rhx, rhy, +1.0, side == "RIGHT")

    set_lm(25, lkx, lky, 0.0)  # LEFT_KNEE
    set_lm(26, rkx, rky, 0.0)  # RIGHT_KNEE
    set_lm(27, lax, lay, 0.0)  # LEFT_ANKLE
    set_lm(28, rax, ray, 0.0)  # RIGHT_ANKLE
    set_lm(31, lfx, lfy, 0.0)  # LEFT_FOOT_INDEX
    set_lm(32, rfx, rfy, 0.0)  # RIGHT_FOOT_INDEX
    return pts


def make_synthetic_rep(
    peak_deg: float,
    knee_bend_deg: float = 0.0,
    side: str = "RIGHT",
    n_frames: int = 36,
    visibility: float = 0.95,
    seed: int = 0,
):
    rng = np.random.default_rng(seed)
    frames = []
    for i in range(n_frames):
        phase = math.sin(math.pi * i / max(n_frames - 1, 1))
        ang = peak_deg * phase
        bend = knee_bend_deg * phase
        frames.append(
            make_pose_frame(
                abduction_deg=ang,
                side=side,
                knee_bend_deg=bend,
                visibility=visibility,
                jitter=0.0005,
                rng=rng,
            )
        )
    return frames


def make_synthetic_session(n_reps: int = 4, seed: int = 42):
    rng = np.random.default_rng(seed)
    frames = []
    timestamps = []
    t = 0.0
    dt = 1.0 / 30.0

    # Initial standing UP frames
    for _ in range(15):
        frames.append(make_pose_frame(abduction_deg=2.0, side="RIGHT", jitter=0.0004, rng=rng))
        timestamps.append(round(t, 6))
        t += dt

    configs = [
        (55.0, 0.0, "RIGHT"),
        (52.0, 28.0, "LEFT"),
        (33.0, 0.0, "RIGHT"),
        (58.0, 0.0, "LEFT"),
    ]
    for r in range(n_reps):
        peak, bend, side = configs[r % len(configs)]
        # Ramp up, hold, ramp down
        for i in range(40):
            phase = math.sin(math.pi * i / 39.0)
            frames.append(
                make_pose_frame(
                    abduction_deg=peak * phase,
                    side=side,
                    knee_bend_deg=bend * phase,
                    jitter=0.0004,
                    rng=rng,
                )
            )
            timestamps.append(round(t, 6))
            t += dt
        # Standing UP frames between reps (ensures MIN_UP_FRAMES + 7-frame smoother registers completion)
        for _ in range(20):
            frames.append(make_pose_frame(abduction_deg=2.0, side=side, jitter=0.0004, rng=rng))
            timestamps.append(round(t, 6))
            t += dt

    return frames, timestamps


def load_or_create_fixtures():
    FIXTURES_DIR.mkdir(parents=True, exist_ok=True)
    reps_path = FIXTURES_DIR / "real_legraise_reps.json"
    session_path = FIXTURES_DIR / "real_legraise_session.json"

    if reps_path.exists():
        with open(reps_path, "r", encoding="utf-8") as f:
            rep_fixtures = json.load(f)
    else:
        rep_fixtures = {
            "source": "synthetic_biomechanical_side_leg_raise_v1",
            "reps": [
                {"name": "good_right", "expected_valid": True, "frames": make_synthetic_rep(55.0, 0.0, "RIGHT", 36, 0.96, 101)},
                {"name": "good_left", "expected_valid": True, "frames": make_synthetic_rep(54.0, 0.0, "LEFT", 32, 0.95, 102)},
                {"name": "bad_knee_bent", "expected_valid": True, "frames": make_synthetic_rep(52.0, 35.0, "RIGHT", 40, 0.94, 103)},
                {"name": "bad_shallow", "expected_valid": True, "frames": make_synthetic_rep(30.0, 0.0, "RIGHT", 28, 0.95, 104)},
                {"name": "degraded_low_vis", "expected_valid": False, "frames": make_synthetic_rep(50.0, 0.0, "RIGHT", 20, 0.25, 105)},
            ],
        }
        with open(reps_path, "w", encoding="utf-8") as f:
            json.dump(rep_fixtures, f)

    if session_path.exists():
        with open(session_path, "r", encoding="utf-8") as f:
            session_fixture = json.load(f)
    else:
        frames, timestamps = make_synthetic_session(n_reps=4, seed=42)
        session_fixture = {
            "source": "synthetic_biomechanical_session_v1",
            "landmarks_list": frames,
            "timestamps": timestamps,
        }
        with open(session_path, "w", encoding="utf-8") as f:
            json.dump(session_fixture, f)

    return rep_fixtures, session_fixture


def raw_onnx_probs(clf: LegRaiseClassifier, rep_frames):
    model_input, mask, _, _ = clf._preprocess(rep_frames, camera_view="front")
    logits = clf.session.run(
        None,
        {
            "features": model_input[None, ...].astype(np.float32),
            "mask": mask[None, ...].astype(np.float32),
        },
    )[0][0]
    return _sigmoid(logits)


def main():
    print("=== NeuralStride Model-Safe Equivalence Gate (T0–T5, ONNX Runtime) ===")
    rep_fixtures, session_fixture = load_or_create_fixtures()
    clf = LegRaiseClassifier(threshold_knee=0.3, threshold_shallow=0.5)

    # ------------------------------------------------------------------
    # T0: Signature Gate
    # ------------------------------------------------------------------
    inputs_map = {inp.name: (tuple(inp.shape), inp.type) for inp in clf.session.get_inputs()}
    assert "features" in inputs_map and "mask" in inputs_map, f"Missing model inputs: {inputs_map}"
    assert inputs_map["features"][0][1:] == (32, 44), f"Unexpected features shape: {inputs_map['features']}"
    assert inputs_map["mask"][0][1:] == (32,), f"Unexpected mask shape: {inputs_map['mask']}"
    assert inputs_map["features"][1] == "tensor(float)", f"Unexpected features dtype: {inputs_map['features']}"
    assert inputs_map["mask"][1] == "tensor(float)", f"Unexpected mask dtype: {inputs_map['mask']}"
    print("[PASS] T0 Signature Gate:", inputs_map)

    # Build 12 synthetic reps (including degraded rep) + fixture reps
    synthetic_reps = [
        make_synthetic_rep(55.0, 0.0, "RIGHT", 34, 0.96, seed=i) if i % 4 == 0 else
        make_synthetic_rep(50.0, 32.0, "LEFT", 42, 0.94, seed=i) if i % 4 == 1 else
        make_synthetic_rep(30.0, 0.0, "RIGHT", 22, 0.95, seed=i) if i % 4 == 2 else
        make_synthetic_rep(48.0, 10.0, "LEFT", 16, 0.93, seed=i)
        for i in range(11)
    ]
    # Insert a degraded rep at index 5 (low visibility -> ValueError)
    synthetic_reps.insert(5, make_synthetic_rep(50.0, 0.0, "RIGHT", 20, 0.2, seed=99))
    assert len(synthetic_reps) == 12

    fixture_reps = [r["frames"] for r in rep_fixtures["reps"]]
    all_reps = synthetic_reps + fixture_reps

    # ------------------------------------------------------------------
    # T1: Direct ONNX forward pass vs predict_rep()
    # ------------------------------------------------------------------
    max_t1_diff = 0.0
    for idx, rep in enumerate(all_reps):
        try:
            p_onnx = raw_onnx_probs(clf, rep)
            out_direct = clf._postprocess(p_onnx)
            out_api = clf.predict_rep(rep)
            for k in ("knee_bent", "shallow"):
                d = abs(out_direct["fault_probabilities"][k] - out_api["fault_probabilities"][k])
                max_t1_diff = max(max_t1_diff, d)
                assert d <= 1e-5, f"T1 failed on rep {idx}: diff {d} > 1e-5"
            assert out_direct["faults"] == out_api["faults"], f"T1 faults mismatch on rep {idx}"
            assert out_direct["predicted_clean"] == out_api["predicted_clean"], f"T1 clean mismatch on rep {idx}"
        except ValueError:
            pass
    print(f"[PASS] T1 Direct ONNX vs predict_rep(): max_prob_diff={max_t1_diff:.3e} (gate <= 1e-5)")

    # ------------------------------------------------------------------
    # T2: Single vs Batch (including ValueError slot parity)
    # ------------------------------------------------------------------
    batch_inputs = all_reps + [[]]  # include empty rep too
    batch_outputs = clf.predict_reps_batch(batch_inputs)
    assert len(batch_outputs) == len(batch_inputs)

    max_t2_diff = 0.0
    error_slots = 0
    for idx, rep in enumerate(batch_inputs):
        b_out = batch_outputs[idx]
        try:
            s_out = clf.predict_rep(rep)
            assert isinstance(b_out, dict), f"T2 slot {idx}: expected dict, got {type(b_out)}"
            assert s_out["faults"] == b_out["faults"], f"T2 flag mismatch at slot {idx}"
            assert s_out["predicted_clean"] == b_out["predicted_clean"], f"T2 clean mismatch at slot {idx}"
            for k in ("knee_bent", "shallow"):
                d = abs(s_out["fault_probabilities"][k] - b_out["fault_probabilities"][k])
                max_t2_diff = max(max_t2_diff, d)
                assert d <= 1e-4, f"T2 prob diff {d} > 1e-4 at slot {idx}"
        except ValueError:
            assert isinstance(b_out, ValueError), f"T2 slot {idx}: expected ValueError, got {type(b_out)}"
            error_slots += 1
    assert error_slots >= 2, f"T2 expected >= 2 ValueError slots, saw {error_slots}"
    print(f"[PASS] T2 Single vs Batch: max_prob_diff={max_t2_diff:.3e}, error_slots={error_slots}")

    # ------------------------------------------------------------------
    # T3: Dict vs Compact (Exact, 0 drift)
    # ------------------------------------------------------------------
    max_t3_feat_diff = 0.0
    max_t3_prob_diff = 0.0
    for idx, rep in enumerate(all_reps):
        compact_rep = [to_compact_frame(f, round_decimals=None) for f in rep]
        # Verify extract_features frame-by-frame
        for fd, fc in zip(rep, compact_rep):
            feat_d, q_d, c_d = extract_features(fd)
            feat_c, q_c, c_c = extract_features(fc)
            assert q_d == q_c, f"T3 quality mismatch on rep {idx}"
            assert c_d == c_c, f"T3 conf mismatch on rep {idx}"
            fd_diff = float(np.max(np.abs(np.array(feat_d) - np.array(feat_c))))
            max_t3_feat_diff = max(max_t3_feat_diff, fd_diff)
            assert fd_diff == 0.0, f"T3 feature drift {fd_diff} on rep {idx}"
        try:
            p_d = raw_onnx_probs(clf, rep)
            p_c = raw_onnx_probs(clf, compact_rep)
            p_diff = float(np.max(np.abs(p_d - p_c)))
            max_t3_prob_diff = max(max_t3_prob_diff, p_diff)
            assert p_diff == 0.0, f"T3 prob drift {p_diff} on rep {idx}"
        except ValueError:
            pass
    print(f"[PASS] T3 Dict vs Compact (Exact): feat_diff={max_t3_feat_diff:.3e}, prob_diff={max_t3_prob_diff:.3e}")

    # ------------------------------------------------------------------
    # T4: 7-Decimal Rounding Gate
    # ------------------------------------------------------------------
    max_t4_prob_diff = 0.0
    flag_flips = 0
    for idx, rep in enumerate(all_reps):
        compact_7 = [to_compact_frame(f, round_decimals=LANDMARK_DECIMALS) for f in rep]
        try:
            p_d = raw_onnx_probs(clf, rep)
            p_7 = raw_onnx_probs(clf, compact_7)
            diff = float(np.max(np.abs(p_d - p_7)))
            max_t4_prob_diff = max(max_t4_prob_diff, diff)
            assert diff <= 1e-4, f"T4 rounding prob diff {diff} > 1e-4 on rep {idx}"
            out_d = clf.predict_rep(rep)
            out_7 = clf.predict_rep(compact_7)
            if out_d["faults"] != out_7["faults"]:
                flag_flips += 1
        except ValueError:
            pass
    assert flag_flips == 0, f"T4 had {flag_flips} flag flips at 7 decimals"
    print(f"[PASS] T4 7-Decimal Rounding Gate: max_prob_diff={max_t4_prob_diff:.3e} (gate <= 1e-4), flag_flips=0")

    # ------------------------------------------------------------------
    # T5: analyze_session() Integration (Dict vs 7-Decimal Compact)
    # ------------------------------------------------------------------
    dict_frames = session_fixture["landmarks_list"]
    timestamps = session_fixture["timestamps"]
    compact_frames_7 = [to_compact_frame(f, round_decimals=LANDMARK_DECIMALS) for f in dict_frames]

    res_dict = NeuralStrideAnalyzer("Side Leg Raise").analyze_session(dict_frames, timestamps)
    res_compact = NeuralStrideAnalyzer("Side Leg Raise").analyze_session(compact_frames_7, timestamps)

    assert res_dict["total_reps"] > 0, "T5 session fixture produced 0 reps"
    assert res_dict["total_reps"] == res_compact["total_reps"], "T5 total_reps mismatch"
    assert res_dict["clean_reps"] == res_compact["clean_reps"], "T5 clean_reps mismatch"
    assert res_dict["classifier_available"] is True and res_compact["classifier_available"] is True
    reps_d = res_dict["classifier"]["rep_results"]
    reps_c = res_compact["classifier"]["rep_results"]
    assert len(reps_d) == len(reps_c) and len(reps_d) > 0, "T5 classifier rep_results count mismatch"

    max_t5_diff = 0.0
    for rd, rc in zip(reps_d, reps_c):
        assert rd["rep_id"] == rc["rep_id"]
        assert rd["start_frame"] == rc["start_frame"]
        assert rd["end_frame"] == rc["end_frame"]
        assert rd["side"] == rc["side"]
        assert rd["faults"] == rc["faults"], f"T5 fault mismatch on rep {rd['rep_id']}"
        for k in ("knee_bent", "shallow"):
            d = abs(rd["fault_probabilities"][k] - rc["fault_probabilities"][k])
            max_t5_diff = max(max_t5_diff, d)
            assert d <= 1e-4, f"T5 prob diff {d} > 1e-4 on rep {rd['rep_id']}"
    assert res_dict["recommended_score"] == res_compact["recommended_score"], (
        f"T5 recommended_score mismatch: {res_dict['recommended_score']} vs {res_compact['recommended_score']}"
    )
    expected_duration = round(timestamps[-1] - timestamps[0], 1)
    assert abs(res_dict["duration_seconds"] - expected_duration) <= 0.2, (
        f"T5 duration_seconds mismatch: got {res_dict['duration_seconds']}, expected ~{expected_duration}"
    )
    print(
        f"[PASS] T5 analyze_session Integration: reps={res_dict['total_reps']}, "
        f"classified={len(reps_d)}, recommended_score={res_dict['recommended_score']}, "
        f"duration={res_dict['duration_seconds']}s, max_prob_diff={max_t5_diff:.3e}"
    )
    print("=== ALL EQUIVALENCE GATES (T0–T5) PASSED ===")


if __name__ == "__main__":
    main()
