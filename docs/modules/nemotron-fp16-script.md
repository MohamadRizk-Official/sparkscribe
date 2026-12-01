# Half-precision speaker-model script (`scripts/nemotron-fp16.py`)

A one-off Python script that makes the half-precision copy of the second speaker model's step
(Nemotron 3 Diarization, ONNX export). It is not part of the app build or `npm test`; it documents how the hosted
`step_fp16.onnx` was produced. Which files the app downloads is covered in [nemotron-files.md](nemotron-files.md).

## What it does
1. Loads the full-precision `step.onnx` and converts it with `onnxconverter_common.float16.convert_float_to_float16`,
   keeping inputs and outputs in full precision (`keep_io_types=True`). The result is about 199 MB instead of 396 MB.
2. The converter leaves some `Cast` nodes casting to the wrong type. The script builds a map of every tensor name to its
   element type (from `value_info`, outputs and inputs) and, for each `Cast` whose output is float or float16, sets its
   `to` attribute to what that output needs. It prints `casts fixed N`.
3. Runs `onnx.shape_inference.infer_shapes` in strict mode, so a broken graph fails here, then saves the file.

## Running it
```
pip install onnx onnxconverter-common
python scripts/nemotron-fp16.py step.onnx step_fp16.onnx
```
The header of the script records the pinned input and output SHA-256 prefixes. The app checks the downloaded file
against its full SHA-256 (see [nemotron-files.md](nemotron-files.md)), so a rebuild that does not match byte for byte
would be refused at download time.
