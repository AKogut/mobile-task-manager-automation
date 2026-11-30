import XCTest

final class TaskFilterUITests: UITestCase {
  private let statusTasks = [
    SeededTask(title: "Plan sprint review", priority: "medium"),
    SeededTask(title: "Review pull requests", priority: "low"),
    SeededTask(title: "Ship release notes", priority: "high", completed: true),
  ]

  private let priorityTasks = [
    SeededTask(title: "High priority task", priority: "high"),
    SeededTask(title: "Medium priority task", priority: "medium"),
    SeededTask(title: "Low priority task", priority: "low"),
  ]

  func test_TC_FILTER_001_statusOpenShowsOnlyOpenTasks() throws {
    let home = try launchWithSeededTasks(statusTasks)

    home.selectStatusFilter("open")
    XCTAssertTrue(home.waitForVisibleTaskCount(2))

    let titles = home.visibleTaskTitles()
    XCTAssertTrue(titles.contains("Plan sprint review"))
    XCTAssertTrue(titles.contains("Review pull requests"))
    XCTAssertFalse(titles.contains("Ship release notes"))
  }

  func test_TC_FILTER_002_statusDoneShowsOnlyCompletedTasks() throws {
    let home = try launchWithSeededTasks(statusTasks)

    home.selectStatusFilter("completed")
    XCTAssertTrue(home.waitForVisibleTaskCount(1))

    let titles = home.visibleTaskTitles()
    XCTAssertEqual(titles, ["Ship release notes"])
    XCTAssertFalse(titles.contains("Plan sprint review"))
    XCTAssertFalse(titles.contains("Review pull requests"))
  }

  func test_TC_FILTER_003_statusAllShowsAllTasks() throws {
    let home = try launchWithSeededTasks(statusTasks)

    home.selectStatusFilter("completed")
    XCTAssertTrue(home.waitForVisibleTaskCount(1))

    home.selectStatusFilter("all")
    XCTAssertTrue(home.waitForVisibleTaskCount(3))
    XCTAssertEqual(home.visibleTaskCount(), 3)
  }

  func test_TC_FILTER_004_statusDoneWithNoCompletedShowsNoResultsCard() throws {
    let home = try launchWithSeededTasks([
      SeededTask(title: "Plan sprint review", priority: "medium"),
      SeededTask(title: "Review pull requests", priority: "low"),
    ])

    home.selectStatusFilter("completed")
    XCTAssertTrue(home.waitForVisibleTaskCount(0))

    XCTAssertTrue(home.isNoResultsCardVisible())
  }

  func test_TC_FILTER_005_priorityHighShowsOnlyHighTasks() throws {
    let home = try launchWithSeededTasks(priorityTasks)

    home.selectPriorityFilter("high")
    XCTAssertTrue(home.waitForVisibleTaskCount(1))

    let titles = home.visibleTaskTitles()
    XCTAssertEqual(titles, ["High priority task"])
    XCTAssertFalse(titles.contains("Medium priority task"))
    XCTAssertFalse(titles.contains("Low priority task"))
  }

  func test_TC_FILTER_006_priorityMediumShowsOnlyMediumTasks() throws {
    let home = try launchWithSeededTasks(priorityTasks)

    home.selectPriorityFilter("medium")
    XCTAssertTrue(home.waitForVisibleTaskCount(1))

    XCTAssertEqual(home.visibleTaskTitles(), ["Medium priority task"])
  }

  func test_TC_FILTER_007_priorityLowShowsOnlyLowTasks() throws {
    let home = try launchWithSeededTasks(priorityTasks)

    home.selectPriorityFilter("low")
    XCTAssertTrue(home.waitForVisibleTaskCount(1))
    XCTAssertEqual(home.visibleTaskTitles(), ["Low priority task"])

    home.selectPriorityFilter("all")
    XCTAssertTrue(home.waitForVisibleTaskCount(3))
    XCTAssertEqual(home.visibleTaskCount(), 3)
  }
}
