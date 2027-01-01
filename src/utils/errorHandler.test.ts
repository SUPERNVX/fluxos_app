import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ErrorHandler, ERROR_CODES, ERROR_MESSAGES } from './errorHandler';

describe('ErrorHandler', () => {
  beforeEach(() => {
    ErrorHandler.clearErrors();
    ErrorHandler.clearErrors(); // ensure clean state
  });

  describe('logError', () => {
    it('returns an AppError with correct fields', () => {
      const error = ErrorHandler.logError('TEST_CODE', 'Test message', 'details', { key: 'value' });
      expect(error.code).toBe('TEST_CODE');
      expect(error.message).toBe('Test message');
      expect(error.details).toBe('details');
      expect(error.context).toEqual({ key: 'value' });
      expect(error.timestamp).toBeInstanceOf(Date);
    });

    it('adds error to recent errors', () => {
      ErrorHandler.logError('CODE1', 'Message 1');
      const errors = ErrorHandler.getRecentErrors();
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe('CODE1');
    });
  });

  describe('getRecentErrors', () => {
    it('returns empty array when no errors', () => {
      expect(ErrorHandler.getRecentErrors()).toEqual([]);
    });

    it('returns last N errors', () => {
      ErrorHandler.logError('C1', 'M1');
      ErrorHandler.logError('C2', 'M2');
      ErrorHandler.logError('C3', 'M3');
      expect(ErrorHandler.getRecentErrors(2)).toHaveLength(2);
      expect(ErrorHandler.getRecentErrors(2)[0].code).toBe('C2');
    });

    it('defaults to 10 errors', () => {
      for (let i = 0; i < 15; i++) {
        ErrorHandler.logError(`C${i}`, `M${i}`);
      }
      expect(ErrorHandler.getRecentErrors()).toHaveLength(10);
    });
  });

  describe('clearErrors', () => {
    it('empties all errors', () => {
      ErrorHandler.logError('C1', 'M1');
      ErrorHandler.logError('C2', 'M2');
      ErrorHandler.clearErrors();
      expect(ErrorHandler.getRecentErrors()).toEqual([]);
    });
  });

  describe('error listeners', () => {
    it('notifies listeners on logError', () => {
      const listener = vi.fn();
      ErrorHandler.addErrorListener(listener);
      ErrorHandler.logError('C1', 'M1');
      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith(expect.objectContaining({ code: 'C1' }));
      ErrorHandler.removeErrorListener(listener);
    });

    it('stops notifying after removeErrorListener', () => {
      const listener = vi.fn();
      ErrorHandler.addErrorListener(listener);
      ErrorHandler.logError('C1', 'M1');
      ErrorHandler.removeErrorListener(listener);
      ErrorHandler.logError('C2', 'M2');
      expect(listener).toHaveBeenCalledTimes(1);
    });
  });

  describe('max errors limit', () => {
    it('keeps only the last 50 errors', () => {
      for (let i = 0; i < 60; i++) {
        ErrorHandler.logError(`C${i}`, `M${i}`);
      }
      expect(ErrorHandler.getRecentErrors(100)).toHaveLength(50);
      expect(ErrorHandler.getRecentErrors(100)[0].code).toBe('C10');
    });
  });
});

describe('ERROR_CODES', () => {
  it('has all expected code keys', () => {
    expect(ERROR_CODES.FILE_UPLOAD_FAILED).toBe('FILE_UPLOAD_FAILED');
    expect(ERROR_CODES.AUDIO_CONTEXT_FAILED).toBe('AUDIO_CONTEXT_FAILED');
    expect(ERROR_CODES.NETWORK_ERROR).toBe('NETWORK_ERROR');
  });
});

describe('ERROR_MESSAGES', () => {
  it('has a message for every error code', () => {
    for (const code of Object.values(ERROR_CODES)) {
      expect(ERROR_MESSAGES[code]).toBeDefined();
      expect(typeof ERROR_MESSAGES[code]).toBe('string');
      expect(ERROR_MESSAGES[code].length).toBeGreaterThan(0);
    }
  });
});
