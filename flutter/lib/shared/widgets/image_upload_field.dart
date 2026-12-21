import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../../core/services/upload_service.dart';
import '../../core/utils/image_compressor.dart';
import '../theme/app_theme.dart';
import 'app_alert.dart';
import 'app_avatar.dart';
import 'product_image.dart';

enum ImagePreviewShape { square, circle }

enum _UploadStage { idle, compressing, uploading }

/// Komponen upload gambar reusable dengan kompresi WebP otomatis sebelum kirim ke S3.
class ImageUploadField extends StatefulWidget {
  final String label;
  final String? helperText;
  final String value;
  final ImagePreset preset;
  final UploadFolder folder;
  final ImagePreviewShape previewShape;
  final double previewSize;
  final bool disabled;
  final ValueChanged<String> onChanged;
  final ValueChanged<bool>? onBusyChanged;

  const ImageUploadField({
    super.key,
    required this.label,
    required this.value,
    required this.preset,
    required this.folder,
    required this.onChanged,
    this.helperText,
    this.previewShape = ImagePreviewShape.square,
    this.previewSize = 84,
    this.disabled = false,
    this.onBusyChanged,
  });

  @override
  State<ImageUploadField> createState() => _ImageUploadFieldState();
}

class _ImageUploadFieldState extends State<ImageUploadField> {
  final _picker = ImagePicker();
  _UploadStage _stage = _UploadStage.idle;
  String? _error;
  String? _stats;

  bool get _busy => _stage != _UploadStage.idle;

  void _setStage(_UploadStage next) {
    if (!mounted) return;
    setState(() => _stage = next);
    widget.onBusyChanged?.call(next != _UploadStage.idle);
  }

  Future<ImageSource?> _pickSource() async {
    if (kIsWeb) return ImageSource.gallery;
    return showModalBottomSheet<ImageSource>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.photo_library_outlined, color: AppTheme.unidaBlue),
              title: const Text('Pilih dari Galeri'),
              onTap: () => Navigator.of(ctx).pop(ImageSource.gallery),
            ),
            ListTile(
              leading: const Icon(Icons.photo_camera_outlined, color: AppTheme.unidaBlue),
              title: const Text('Ambil dari Kamera'),
              onTap: () => Navigator.of(ctx).pop(ImageSource.camera),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _handlePickAndUpload() async {
    final source = await _pickSource();
    if (source == null || !mounted) return;

    try {
      final picked = await _picker.pickImage(source: source);
      if (picked == null || !mounted) return;

      setState(() {
        _error = null;
        _stats = null;
      });
      _setStage(_UploadStage.compressing);

      final rawBytes = await picked.readAsBytes();
      final compressed = await ImageCompressor.compressToWebp(
        rawBytes,
        filename: picked.name,
        preset: widget.preset,
      );

      _setStage(_UploadStage.uploading);
      final uploaded = await UploadService.instance.uploadWebp(
        bytes: compressed.bytes,
        filename: compressed.filename,
        folder: widget.folder,
      );

      if (!mounted) return;
      widget.onChanged(uploaded.url);
      setState(() {
        _stats =
            '${ImageCompressor.formatFileSize(compressed.originalSize)} -> ${ImageCompressor.formatFileSize(compressed.compressedSize)} · WebP';
      });
    } catch (e) {
      if (mounted) {
        setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      _setStage(_UploadStage.idle);
    }
  }

  Widget _buildPreview() {
    if (widget.previewShape == ImagePreviewShape.circle) {
      return AppAvatar(
        avatarUrl: widget.value.trim().isEmpty ? null : widget.value.trim(),
        name: widget.label,
        size: widget.previewSize,
      );
    }

    return ClipRRect(
      borderRadius: BorderRadius.circular(AppTheme.radiusMd),
      child: Container(
        width: widget.previewSize,
        height: widget.previewSize,
        color: AppTheme.surfaceMuted,
        child: widget.value.trim().isNotEmpty
            ? ProductImage(
                widget.value.trim(),
                width: widget.previewSize,
                height: widget.previewSize,
                fit: BoxFit.cover,
              )
            : const Center(
                child: Text(
                  'Kosong',
                  style: TextStyle(fontSize: 11, color: AppTheme.muted),
                ),
              ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cfg = ImageCompressor.presets[widget.preset]!;
    final defaultHint =
        'Otomatis dikompres ke WebP (maks ${cfg.maxSide}px, target <= ${ImageCompressor.formatFileSize(cfg.targetMaxBytes)}) sebelum diunggah.';
    final buttonText = switch (_stage) {
      _UploadStage.compressing => 'Mengompres ke WebP...',
      _UploadStage.uploading => 'Mengunggah...',
      _UploadStage.idle =>
        widget.value.trim().isNotEmpty ? 'Ganti Gambar' : 'Pilih & Unggah Gambar',
    };

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          widget.label,
          style: const TextStyle(
            fontWeight: FontWeight.w700,
            fontSize: 13.5,
            color: AppTheme.unidaText,
          ),
        ),
        const SizedBox(height: 8),
        Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            _buildPreview(),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          minimumSize: const Size(0, 38),
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                        ),
                        onPressed: (widget.disabled || _busy)
                            ? null
                            : () => unawaited(_handlePickAndUpload()),
                        icon: _busy
                            ? const SizedBox(
                                width: 14,
                                height: 14,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : const Icon(Icons.upload_outlined, size: 16),
                        label: Text(buttonText, style: const TextStyle(fontSize: 12.5)),
                      ),
                      if (widget.value.trim().isNotEmpty && !_busy)
                        OutlinedButton(
                          style: OutlinedButton.styleFrom(
                            foregroundColor: AppTheme.danger,
                            side: const BorderSide(color: AppTheme.danger),
                            minimumSize: const Size(0, 38),
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                          ),
                          onPressed: widget.disabled
                              ? null
                              : () {
                                  setState(() {
                                    _error = null;
                                    _stats = null;
                                  });
                                  widget.onChanged('');
                                },
                          child: const Text('Hapus', style: TextStyle(fontSize: 12.5)),
                        ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    widget.helperText ?? defaultHint,
                    style: const TextStyle(fontSize: 11.5, color: AppTheme.muted, height: 1.35),
                  ),
                  if (_stats != null) ...[
                    const SizedBox(height: 4),
                    Text(
                      'Terkompresi & terunggah: $_stats',
                      style: const TextStyle(
                        fontSize: 11.5,
                        color: AppTheme.success,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
        if (_error != null) ...[
          const SizedBox(height: 8),
          AppAlert.danger(_error!),
        ],
      ],
    );
  }
}
