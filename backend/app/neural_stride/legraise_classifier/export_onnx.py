"""
Offline export script: converts legraise_cnn_lstm.keras -> legraise_cnn_lstm.onnx
and verifies numerical parity between TensorFlow and ONNX Runtime.

Usage (from backend/):
    .\.venv\Scripts\python.exe -m app.neural_stride.legraise_classifier.export_onnx
"""

import json
from pathlib import Path

import keras
from keras import layers
import numpy as np
import onnxruntime as ort
import tensorflow as tf
import tf2onnx

PACKAGE_DIR = Path(__file__).resolve().parent


@keras.saving.register_keras_serializable(package="legraise")
class MaskMultiply(layers.Layer):
    def call(self, inputs):
        x, mask = inputs
        return x * tf.expand_dims(mask, axis=-1)


@keras.saving.register_keras_serializable(package="legraise")
class PoolMask(layers.Layer):
    def call(self, mask):
        return mask[:, 0::2]


def export_and_verify(model_dir: Path = PACKAGE_DIR, opset: int = 15) -> Path:
    keras_path = model_dir / "legraise_cnn_lstm.keras"
    onnx_path = model_dir / "legraise_cnn_lstm.onnx"
    label_path = model_dir / "label_names.json"

    with open(label_path, "r", encoding="utf-8") as f:
        cfg = json.load(f)
    window_len = int(cfg["window_len"])

    model = keras.models.load_model(keras_path, compile=False)

    input_sig = [
        tf.TensorSpec(shape=(None, window_len, 44), dtype=tf.float32, name="features"),
        tf.TensorSpec(shape=(None, window_len), dtype=tf.float32, name="mask"),
    ]

    @tf.function(input_signature=input_sig)
    def infer(features, mask):
        return model({"features": features, "mask": mask}, training=False)

    tf2onnx.convert.from_function(
        infer,
        input_signature=input_sig,
        opset=opset,
        output_path=str(onnx_path),
    )
    print(f"Exported ONNX model to: {onnx_path}")

    # Verify numerical parity across unmasked, partially-masked, and zero-masked batches
    session = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    input_names = [inp.name for inp in session.get_inputs()]
    assert input_names == ["features", "mask"], f"Unexpected ONNX inputs: {input_names}"

    rng = np.random.default_rng(42)
    test_cases = [
        (
            "single_unmasked",
            rng.standard_normal((1, window_len, 44), dtype=np.float32),
            np.ones((1, window_len), dtype=np.float32),
        ),
        (
            "batch_padded_masked",
            rng.standard_normal((4, window_len, 44), dtype=np.float32),
            np.array(
                [
                    [1.0] * 32,
                    [1.0] * 20 + [0.0] * 12,
                    [1.0] * 8 + [0.0] * 24,
                    [1.0] * 16 + [0.0] * 16,
                ],
                dtype=np.float32,
            ),
        ),
        (
            "zero_masked",
            np.zeros((2, window_len, 44), dtype=np.float32),
            np.zeros((2, window_len), dtype=np.float32),
        ),
    ]

    max_diff_overall = 0.0
    for name, features, mask in test_cases:
        tf_out = infer(tf.constant(features), tf.constant(mask)).numpy()
        onnx_out = session.run(None, {"features": features, "mask": mask})[0]
        diff = float(np.max(np.abs(tf_out - onnx_out)))
        max_diff_overall = max(max_diff_overall, diff)
        print(f"  [{name}] max |tf - onnx| = {diff:.2e}")
        assert diff < 1e-4, f"Parity check failed for {name}: max diff {diff} >= 1e-4"

    print(f"Parity check PASSED (max diff = {max_diff_overall:.2e} < 1e-4)")
    return onnx_path


if __name__ == "__main__":
    export_and_verify()
