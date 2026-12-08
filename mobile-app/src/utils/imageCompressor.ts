import * as ImageManipulator from 'expo-image-manipulator';

export interface CompressedImageResult {
  uri: string;
  width?: number;
  height?: number;
}

/**
 * Compresses and resizes a leaf photo before local AI analysis.
 * Falls back safely to the original URI for sample/virtual images or web/simulator environments.
 */
export const compressLeafImage = async (
  uri: string
): Promise<CompressedImageResult> => {
  if (!uri || uri.startsWith('sample://') || uri.startsWith('data:')) {
    return { uri };
  }

  try {
    const manipulated = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 1024 } }],
      { compress: 0.82, format: ImageManipulator.SaveFormat.JPEG }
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
