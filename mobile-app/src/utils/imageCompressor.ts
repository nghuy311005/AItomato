import * as ImageManipulator from 'expo-image-manipulator';

export interface CompressedImageResult {
  uri: string;
  width?: number;
  height?: number;
}

export interface CompressLeafOptions {
  cropCenterSquare?: boolean;
}

/**
 * Normalizes EXIF orientation, optionally crops the center framing square
 * for live camera shots, and compresses the leaf photo to JPEG.
 */
export const compressLeafImage = async (
  uri: string,
  options: CompressLeafOptions = {}
): Promise<CompressedImageResult> => {
  if (!uri || uri.startsWith('sample://') || uri.startsWith('data:')) {
    return { uri };
  }

  try {
    // First pass bakes EXIF rotation into pixel coordinates so crop dimensions are upright.
    const upright = await ImageManipulator.manipulateAsync(uri, [], {
      compress: 0.94,
      format: ImageManipulator.SaveFormat.JPEG,
    });

    const actions: ImageManipulator.Action[] = [];
    const width = upright.width;
    const height = upright.height;

    if (
      options.cropCenterSquare &&
      width >= 64 &&
      height >= 64 &&
      Math.abs(width - height) > Math.min(width, height) * 0.08
    ) {
      // Take full shorter dimension as a square crop so we never cut off edges of the framed leaf.
      const side = Math.min(width, height);
      const originX = Math.max(0, Math.round((width - side) / 2));
      const originY = Math.max(
        0,
        Math.min(height - side, Math.round((height - side) * 0.45))
      );

      actions.push({
        crop: {
          originX,
          originY,
          width: side,
          height: side,
        },
      });

      if (side > 1024) {
        actions.push({ resize: { width: 1024 } });
      }
    } else if (width > 1024) {
      actions.push({ resize: { width: 1024 } });
    }

    if (actions.length === 0) {
      return {
        uri: upright.uri,
        width: upright.width,
        height: upright.height,
      };
    }

    const manipulated = await ImageManipulator.manipulateAsync(
      upright.uri,
      actions,
      { compress: 0.88, format: ImageManipulator.SaveFormat.JPEG }
    );
    return {
      uri: manipulated.uri,
      width: manipulated.width,
      height: manipulated.height,
    };
  } catch {
    return { uri };
  }
};
