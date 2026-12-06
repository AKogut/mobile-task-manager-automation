import {
  PRIORITY_FILTER_FIXTURES,
  SORT_FILTER_FIXTURES,
  STATUS_FILTER_FIXTURES,
} from '../../data/taskFixtures';
import { TaskHelper } from '../../helpers/TaskHelper';
import { HomePage } from '../../pages';

describe('Tasks — Status filter', () => {
  const homePage = new HomePage();
  const taskHelper: TaskHelper = new TaskHelper();

  before(async () => {
    await taskHelper.seedTasks(
      [
        STATUS_FILTER_FIXTURES.openOne,
        STATUS_FILTER_FIXTURES.openTwo,
        STATUS_FILTER_FIXTURES.completed,
      ],
      { completedTitles: [STATUS_FILTER_FIXTURES.completed.title] },
    );
  });

  beforeEach(async () => {
    await homePage.resetFilters();
  });

  it('TC-FILTER-001 — Status filter "Open" shows only open tasks', async () => {
    await homePage.tapStatusFilter('open');
    await homePage.waitForVisibleTaskCount(2);

    const titles = await homePage.getVisibleTaskTitles();

    expect(titles).toContain(STATUS_FILTER_FIXTURES.openOne.title);
    expect(titles).toContain(STATUS_FILTER_FIXTURES.openTwo.title);
    expect(titles).not.toContain(STATUS_FILTER_FIXTURES.completed.title);
  });

  it('TC-FILTER-002 — Status filter "Done" shows only completed tasks', async () => {
    await homePage.tapStatusFilter('completed');
    await homePage.waitForVisibleTaskCount(1);

    const titles = await homePage.getVisibleTaskTitles();

    expect(titles).toEqual([STATUS_FILTER_FIXTURES.completed.title]);
    expect(titles).not.toContain(STATUS_FILTER_FIXTURES.openOne.title);
    expect(titles).not.toContain(STATUS_FILTER_FIXTURES.openTwo.title);
  });

  it('TC-FILTER-003 — Status filter "All" shows all tasks', async () => {
    await homePage.tapStatusFilter('completed');
    await homePage.waitForVisibleTaskCount(1);

    await homePage.tapStatusFilter('all');
    await homePage.waitForVisibleTaskCount(3);

    expect(await homePage.getVisibleTaskCount()).toBe(3);
  });
});

describe('Tasks — Status filter without completed tasks', () => {
  const homePage = new HomePage();
  const taskHelper: TaskHelper = new TaskHelper();

  before(async () => {
    await taskHelper.seedTasks([
      STATUS_FILTER_FIXTURES.openOne,
      STATUS_FILTER_FIXTURES.openTwo,
    ]);
  });

  it('TC-FILTER-004 — Status filter "Done" with no completed tasks shows the no-results card', async () => {
    await homePage.tapStatusFilter('completed');
    await homePage.waitForVisibleTaskCount(0);

    expect(await homePage.isNoResultsCardVisible()).toBe(true);
  });
});

describe('Tasks — Priority filter', () => {
  const homePage = new HomePage();
  const taskHelper: TaskHelper = new TaskHelper();

  before(async () => {
    await taskHelper.seedTasks([
      PRIORITY_FILTER_FIXTURES.high,
      PRIORITY_FILTER_FIXTURES.medium,
      PRIORITY_FILTER_FIXTURES.low,
    ]);
  });

  beforeEach(async () => {
    await homePage.resetFilters();
  });

  it('TC-FILTER-005 — Priority filter "High" shows only high priority tasks', async () => {
    await homePage.tapPriorityFilter('high');
    await homePage.waitForVisibleTaskCount(1);

    const titles = await homePage.getVisibleTaskTitles();

    expect(titles).toEqual([PRIORITY_FILTER_FIXTURES.high.title]);
    expect(titles).not.toContain(PRIORITY_FILTER_FIXTURES.medium.title);
    expect(titles).not.toContain(PRIORITY_FILTER_FIXTURES.low.title);
  });

  it('TC-FILTER-006 — Priority filter "Medium" shows only medium priority tasks', async () => {
    await homePage.tapPriorityFilter('medium');
    await homePage.waitForVisibleTaskCount(1);

    expect(await homePage.getVisibleTaskTitles()).toEqual([
      PRIORITY_FILTER_FIXTURES.medium.title,
    ]);
  });

  it('TC-FILTER-007 — Priority filter "Low" shows only low priority tasks', async () => {
    await homePage.tapPriorityFilter('low');
    await homePage.waitForVisibleTaskCount(1);

    expect(await homePage.getVisibleTaskTitles()).toEqual([
      PRIORITY_FILTER_FIXTURES.low.title,
    ]);

    await homePage.tapPriorityFilter('all');
    await homePage.waitForVisibleTaskCount(3);

    expect(await homePage.getVisibleTaskCount()).toBe(3);
  });
});

describe('Tasks — Combined filters, badge and clear', () => {
  const homePage = new HomePage();
  const taskHelper: TaskHelper = new TaskHelper();

  const priorityOrder = [
    SORT_FILTER_FIXTURES.completedHigh.title,
    SORT_FILTER_FIXTURES.openHigh.title,
    SORT_FILTER_FIXTURES.openLow.title,
  ];

  beforeEach(async () => {
    await taskHelper.seedTasks(
      [
        SORT_FILTER_FIXTURES.openHigh,
        SORT_FILTER_FIXTURES.openLow,
        SORT_FILTER_FIXTURES.completedHigh,
      ],
      { completedTitles: [SORT_FILTER_FIXTURES.completedHigh.title] },
    );
  });

  it('TC-FILTER-008 — Status and priority filters applied together', async () => {
    await homePage.tapStatusFilter('open');
    await homePage.tapPriorityFilter('high');
    await homePage.waitForVisibleTaskCount(1);

    expect(await homePage.getVisibleTaskTitles()).toEqual([
      SORT_FILTER_FIXTURES.openHigh.title,
    ]);
  });

  it('TC-FILTER-009 — Active filter badge shows count when one filter is active', async () => {
    await homePage.tapStatusFilter('open');

    expect(await homePage.getActiveFiltersCount()).toBe('1 filter active');
  });

  it('TC-FILTER-010 — Active filter badge shows count when two filters are active', async () => {
    await homePage.tapStatusFilter('open');
    await homePage.tapPriorityFilter('high');

    expect(await homePage.getActiveFiltersCount()).toBe('2 filters active');
  });

  it('TC-FILTER-011 — Active filter badge is hidden when no filters are active', async () => {
    await homePage.waitForVisibleTaskCount(3);

    expect(await homePage.isActiveFiltersBadgeVisible()).toBe(false);
  });

  it('TC-FILTER-012 — Clear filters resets status and priority to "All"', async () => {
    await homePage.tapStatusFilter('open');
    await homePage.tapPriorityFilter('high');
    await homePage.waitForVisibleTaskCount(1);

    await homePage.tapClearFilters();
    await homePage.waitForVisibleTaskCount(3);

    expect(await homePage.isStatusFilterSelected('all')).toBe(true);
    expect(await homePage.isPriorityFilterSelected('all')).toBe(true);
    expect(await homePage.getVisibleTaskCount()).toBe(3);
    expect(await homePage.isActiveFiltersBadgeVisible()).toBe(false);
  });

  it('TC-FILTER-013 — Clear filters resets the search input', async () => {
    await homePage.searchFor(SORT_FILTER_FIXTURES.openHigh.title);
    await homePage.waitForVisibleTaskCount(1);

    await homePage.tapClearFilters();
    await homePage.waitForVisibleTaskCount(3);

    expect(await homePage.isSearchEmpty()).toBe(true);
    expect(await homePage.getVisibleTaskCount()).toBe(3);
  });

  it('TC-FILTER-014 — Clear filters does not reset the sort selection', async () => {
    await homePage.sortBy('priority');
    await homePage.tapStatusFilter('open');
    await homePage.waitForVisibleTaskCount(2);

    await homePage.tapClearFilters();
    await homePage.waitForVisibleTaskCount(3);
    await homePage.waitForTaskOrder(priorityOrder);

    expect(await homePage.isSortSelected('priority')).toBe(true);
    expect(await homePage.getVisibleTaskTitles()).toEqual(priorityOrder);
  });
});
