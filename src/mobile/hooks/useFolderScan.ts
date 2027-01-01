import { useState, useCallback } from 'react';
import { Directory } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import { FilePicker } from '@capawesome/capacitor-file-picker';
import { FileService } from '../services/FileService';
import { StorageService } from '../services/StorageService';
import { DatabaseService } from '../services/DatabaseService';
import { scanLock } from '../services/scanLock';
import { computeMetadata } from '../../lib/computeMetadata';

export interface UseFolderScanReturn {
  isScanning: boolean;
  scanResult: string;
  setScanResult: (value: string) => void;
  handleScanDefaultFolders: () => Promise<void>;
  handleOpenFolderBrowser: () => Promise<void>;
}

export const useFolderScan = (t: (key: string, options?: Record<string, unknown>) => string): UseFolderScanReturn => {
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState('');

  const scanAndSaveFolder = useCallback(async (folderPath: string): Promise<number> => {
    setScanResult(t('library.scanning'));
    const audioFiles = await FileService.scanFolderRecursively(
      folderPath,
      Directory.ExternalStorage,
      (count) => setScanResult(t('library.scanning') + ` (${count})`),
    );

    if (audioFiles.length === 0) {
      return 0;
    }

    setScanResult(t('library.processing', { current: 0, total: audioFiles.length }));
    const tracks = await FileService.convertToTracks(audioFiles, (processed, total) => {
      setScanResult(t('library.processing', { current: processed, total }));
    });

    const existingTracks = await DatabaseService.getTracks();
    const existingUris = new Set(existingTracks.map((t) => t.fileUrl));
    const newTracks = tracks.filter((t) => !existingUris.has(t.fileUrl));

    if (newTracks.length > 0) {
      const allTracks = [...existingTracks, ...newTracks];
      const { computedArtists, computedAlbums } = computeMetadata(allTracks);
      await DatabaseService.saveLibrary(allTracks, computedArtists, computedAlbums);
    }

    return newTracks.length;
  }, [t]);

  const handleScanDefaultFolders = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) {
      alert(t('about_content.android_only'));
      return;
    }

    // saveLibrary deletes anything absent from its input, so this partial
    // scan MUST merge with the existing library first. The process-wide
    // mutex keeps us from racing useLibrary.refresh() or a folder pick.
    if (!scanLock.acquire()) {
      setScanResult(t('library.scanning'));
      return;
    }

    setIsScanning(true);
    setScanResult('');

    try {
      const hasPermission = await FileService.checkPermissions();
      if (!hasPermission) {
        const granted = await FileService.requestPermissions();
        if (!granted) {
          alert(t('library.permission_needed'));
          setIsScanning(false);
          return;
        }
      }

      setScanResult(t('library.scanning'));
      const audioFiles = await FileService.scanDefaultFolders((count, folder) => {
        setScanResult(`${folder}: ${count}...`);
      });

      if (audioFiles.length === 0) {
        setScanResult(t('library.empty'));
        setIsScanning(false);
        return;
      }

      setScanResult(t('library.processing', { current: 0, total: audioFiles.length }));
      const scannedTracks = await FileService.convertToTracks(audioFiles, (processed, total) => {
        setScanResult(t('library.processing', { current: processed, total }));
      });

      const existingTracks = await DatabaseService.getTracks();
      const existingUris = new Set(existingTracks.map((track) => track.fileUrl));
      const newTracks = scannedTracks.filter((track) => !existingUris.has(track.fileUrl));
      const allTracks = [...existingTracks, ...newTracks];

      if (allTracks.length > 0) {
        const { computedArtists, computedAlbums } = computeMetadata(allTracks);
        await DatabaseService.saveLibrary(allTracks, computedArtists, computedAlbums);
      }

      setScanResult(t('settings.scan_result', { count: allTracks.length }));
    } catch (error) {
      console.error('Error scanning folders:', error);
      setScanResult(t('common.error'));
    } finally {
      scanLock.release();
      setIsScanning(false);
    }
  }, [t]);

  const handleOpenFolderBrowser = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) {
      alert(t('about_content.android_only'));
      return;
    }

    try {
      const hasPermission = await FileService.checkPermissions();
      if (!hasPermission) {
        const granted = await FileService.requestPermissions();
        if (!granted) {
          alert(t('library.permission_needed'));
          return;
        }
      }

      const result = await FilePicker.pickDirectory();

      if (result && result.path) {
        let folderPath = result.path;

        if (folderPath.includes('%3A')) {
          folderPath = decodeURIComponent(folderPath.split('%3A').pop() || '');
        } else if (folderPath.includes(':')) {
          folderPath = folderPath.split(':').pop() || '';
        }

        if (folderPath) {
          if (!scanLock.acquire()) {
            setScanResult(t('library.scanning'));
            return;
          }

          setIsScanning(true);
          setScanResult('');

          try {
            const newCount = await scanAndSaveFolder(folderPath);
            StorageService.addCustomFolder(folderPath);

            setScanResult(
              newCount > 0
                ? t('settings.scan_result', { count: newCount })
                : t('settings.no_new_songs'),
            );
          } catch (scanError) {
            console.error('Error scanning folder:', scanError);
            setScanResult(t('common.error') + `: ${folderPath}`);
          } finally {
            scanLock.release();
            setIsScanning(false);
          }
        }
      }
    } catch (error) {
      console.error('Error selecting folder:', error);
      if (!(error as Error).message?.includes('cancel')) {
        alert(t('common.error'));
      }
    }
  }, [t, scanAndSaveFolder]);

  return {
    isScanning,
    scanResult,
    setScanResult,
    handleScanDefaultFolders,
    handleOpenFolderBrowser,
  };
};
