"""
NeuralStride 3D — Leg Raise Classifier Latency Benchmark
========================================================
Compares:
  - 1-rep inference: eager self.model(...) vs compiled @tf.function _infer
  - 12-rep session: 12 sequential eager calls vs 1 batched predict_reps_batch() call
"""

import sys
import time
from pathlib import Path

import numpy as np
import tensorflow as tf

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.neural_stride.legraise_classifier.classifier import (  # noqa: E402
    LegRaiseClassifier,
    _sigmoid,
)
from tests.test_legraise_equivalence import make_synthetic_rep  # noqa: E402


def main():
    clf = LegRaiseClassifier(threshold_knee=0.3, threshold_shallow=0.5)
    reps_12 = [make_synthetic_rep(52.0, 5.0 * (i % 3), "RIGHT" if i % 2 == 0 else "LEFT", 36, 0.95, seed=i) for i in range(12)]
    rep_1 = reps_12[0]

    # Pre-build tensors for pure forward-pass comparison
    feat_1, mask_1, _, _ = clf._preprocess(rep_1)
    t_feat_1 = tf.constant(feat_1[None, ...], dtype=tf.float32)
    t_mask_1 = tf.constant(mask_1[None, ...], dtype=tf.float32)

    # Warm up eager path once
    _ = clf.model({"features": t_feat_1, "mask": t_mask_1}, training=False).numpy()

    runs = 10

    # 1. Single rep eager forward
    t0 = time.perf_counter()
    for _ in range(runs):
        logits = clf.model({"features": t_feat_1, "mask": t_mask_1}, training=False).numpy()[0]
        _ = _sigmoid(logits)
    eager_1_ms = (time.perf_counter() - t0) * 1000 / runs

    # 2. Single rep @tf.function forward
    t0 = time.perf_counter()
    for _ in range(runs):
        logits = clf._infer(t_feat_1, t_mask_1).numpy()[0]
        _ = _sigmoid(logits)
    graph_1_ms = (time.perf_counter() - t0) * 1000 / runs

    # 3. Single rep end-to-end predict_rep
    t0 = time.perf_counter()
    for _ in range(runs):
        _ = clf.predict_rep(rep_1)
    e2e_1_ms = (time.perf_counter() - t0) * 1000 / runs

    # 4. 12-rep sequential eager
    t0 = time.perf_counter()
    for _ in range(5):
        for r in reps_12:
            mi, mk, vf, tf_c = clf._preprocess(r)
            lg = clf.model(
                {"features": tf.constant(mi[None, ...]), "mask": tf.constant(mk[None, ...])},
                training=False,
            ).numpy()[0]
            _ = clf._postprocess(_sigmoid(lg), vf, tf_c)
    seq_12_eager_ms = (time.perf_counter() - t0) * 1000 / 5

    # 5. 12-rep batched predict_reps_batch
    t0 = time.perf_counter()
    for _ in range(5):
        _ = clf.predict_reps_batch(reps_12)
    batch_12_ms = (time.perf_counter() - t0) * 1000 / 5

    print("=== LegRaiseClassifier Latency Benchmark ===")
    print(f"1-rep forward (eager):              {eager_1_ms:7.2f} ms")
    print(f"1-rep forward (@tf.function):       {graph_1_ms:7.2f} ms  ({eager_1_ms / max(graph_1_ms, 1e-6):.2f}x faster)")
    print(f"1-rep end-to-end predict_rep():     {e2e_1_ms:7.2f} ms")
    print(f"12-rep sequential (eager):          {seq_12_eager_ms:7.2f} ms")
    print(f"12-rep batched predict_reps_batch:  {batch_12_ms:7.2f} ms  ({seq_12_eager_ms / max(batch_12_ms, 1e-6):.2f}x faster)")


if __name__ == "__main__":
    main()
