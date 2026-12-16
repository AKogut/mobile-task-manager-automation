import {
  addDays,
  addMonths,
  formatCalendarMonth,
  formatDateInputValue,
  formatDaysRemaining,
  formatDueDateParts,
  formatDueLabel,
  getCalendarDates,
  getDaysUntilDue,
  parseDateInputValue,
  parseUtcDueDate,
  startOfMonth,
  startOfToday,
} from '@/features/tasks/taskDates';

describe('taskDates', () => {
  describe('date arithmetic', () => {
    it('adds days across a month boundary without mutating the input', () => {
      const start = new Date(2026, 10, 30);

      expect(formatDateInputValue(addDays(start, 2))).toBe('2026-12-02');
      expect(formatDateInputValue(start)).toBe('2026-11-30');
    });

    it('subtracts days across a year boundary', () => {
      expect(formatDateInputValue(addDays(new Date(2026, 0, 1), -1))).toBe(
        '2025-12-31',
      );
    });

    it('adds months across a year boundary', () => {
      expect(formatDateInputValue(addMonths(new Date(2026, 10, 15), 2))).toBe(
        '2027-01-15',
      );
    });

    it.each([
      ['a month without the 31st', new Date(2027, 0, 31), 1, '2027-02-28'],
      ['a leap February', new Date(2028, 0, 31), 1, '2028-02-29'],
      ['a year boundary', new Date(2026, 11, 31), 2, '2027-02-28'],
      ['a step back', new Date(2027, 2, 31), -1, '2027-02-28'],
      ['a 30-day month', new Date(2026, 9, 31), 1, '2026-11-30'],
    ])('ends on the last day of %s', (_, start, months, expected) => {
      const before = formatDateInputValue(start);

      expect(formatDateInputValue(addMonths(start, months))).toBe(expected);
      expect(formatDateInputValue(start)).toBe(before);
    });

    it('returns the first day of the month', () => {
      expect(formatDateInputValue(startOfMonth(new Date(2026, 10, 30)))).toBe(
        '2026-11-01',
      );
    });
  });

  describe('date input values', () => {
    it('zero-pads the month and the day', () => {
      expect(formatDateInputValue(new Date(2026, 0, 5))).toBe('2026-01-05');
    });

    it('parses a valid value back into the same calendar day', () => {
      const parsed = parseDateInputValue('2026-11-30');

      expect(parsed).not.toBeNull();
      expect(parsed && formatDateInputValue(parsed)).toBe('2026-11-30');
    });

    it.each(['2026-11-3', '30-11-2026', '2026/11/30', '', 'not a date'])(
      'rejects the malformed value %p',
      value => {
        expect(parseDateInputValue(value)).toBeNull();
      },
    );

    it.each(['2026-02-29', '2026-02-30', '2026-13-01', '2026-04-31'])(
      'rejects the impossible date %p',
      value => {
        expect(parseDateInputValue(value)).toBeNull();
      },
    );

    it('accepts a leap day in a leap year', () => {
      expect(parseDateInputValue('2028-02-29')).not.toBeNull();
    });
  });

  describe('parseUtcDueDate', () => {
    it('keeps the stored calendar day in local time', () => {
      const date = parseUtcDueDate('2026-11-30');

      expect(date?.getFullYear()).toBe(2026);
      expect(date?.getMonth()).toBe(10);
      expect(date?.getDate()).toBe(30);
    });

    it('returns null for an unparsable due date', () => {
      expect(parseUtcDueDate('soon')).toBeNull();
    });
  });

  describe('calendar grid', () => {
    it('labels the visible month', () => {
      expect(formatCalendarMonth(new Date(2026, 10, 12))).toBe('November 2026');
    });

    it('builds six full weeks starting on the Sunday before the month', () => {
      const dates = getCalendarDates(new Date(2026, 11, 15));

      expect(dates).toHaveLength(42);
      expect(dates[0]?.key).toBe('2026-11-29');
      expect(dates[0]?.date.getDay()).toBe(0);
      expect(dates[41]?.key).toBe('2027-01-09');
    });

    it('marks only the days of the visible month as current', () => {
      const dates = getCalendarDates(new Date(2026, 11, 15));
      const currentMonth = dates.filter(date => date.isCurrentMonth);

      expect(currentMonth).toHaveLength(31);
      expect(currentMonth[0]?.key).toBe('2026-12-01');
      expect(currentMonth[30]?.key).toBe('2026-12-31');
      expect(dates[2]).toMatchObject({
        key: '2026-12-01',
        day: 1,
        isCurrentMonth: true,
      });
      expect(dates[1]?.isCurrentMonth).toBe(false);
    });

    it('starts on the first of the month when that day is a Sunday', () => {
      expect(getCalendarDates(new Date(2026, 10, 18))[0]?.key).toBe(
        '2026-11-01',
      );
    });
  });

  describe('relative due labels', () => {
    beforeEach(() => {
      jest.useFakeTimers({ now: new Date(2026, 10, 30, 15, 45) });
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('starts today at local midnight', () => {
      const today = startOfToday();

      expect(formatDateInputValue(today)).toBe('2026-11-30');
      expect(today.getHours()).toBe(0);
      expect(today.getMinutes()).toBe(0);
    });

    it.each([
      ['2026-11-30', 0, 'Due today', 'Due today'],
      ['2026-12-01', 1, 'Due tomorrow', '1 day left'],
      ['2026-12-07', 7, 'Due in 7 days', '7 days left'],
      ['2026-11-29', -1, 'Overdue', 'Overdue by 1 day'],
      ['2026-11-27', -3, 'Overdue', 'Overdue by 3 days'],
    ])(
      'describes a task due on %s (%i days away)',
      (dueDate, days, label, remaining) => {
        expect(getDaysUntilDue(dueDate)).toBe(days);
        expect(formatDueLabel(dueDate)).toBe(label);
        expect(formatDaysRemaining(dueDate)).toBe(remaining);
      },
    );

    it('describes a missing or invalid due date', () => {
      expect(getDaysUntilDue('')).toBeNull();
      expect(formatDueLabel('')).toBe('No due date');
      expect(formatDaysRemaining('invalid')).toBe('No deadline');
    });
  });

  describe('formatDueDateParts', () => {
    it('splits a due date into display parts in UTC', () => {
      expect(formatDueDateParts('2026-11-30')).toEqual({
        weekday: 'Mon',
        month: 'Nov',
        day: '30',
        year: '2026',
      });
    });

    it('falls back to placeholder parts for an invalid due date', () => {
      expect(formatDueDateParts('someday')).toEqual({
        weekday: 'Due',
        month: 'Date',
        day: '--',
        year: 'someday',
      });
    });
  });
});
