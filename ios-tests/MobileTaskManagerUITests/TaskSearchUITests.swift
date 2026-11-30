import XCTest

final class TaskSearchUITests: UITestCase {
  private let searchTasks = [
    SeededTask(title: "Buy groceries", priority: "high"),
    SeededTask(title: "Buy milk", priority: "medium"),
    SeededTask(title: "Call dentist", priority: "low"),
    SeededTask(title: "Pay rent", priority: "medium"),
  ]

  func test_TC_SEARCH_001_exactTitleMatch() throws {
    let home = try launchWithSeededTasks(searchTasks)

    home.search("Pay rent")
    XCTAssertTrue(home.waitForVisibleTaskCount(1))

    let titles = home.visibleTaskTitles()
    XCTAssertEqual(titles, ["Pay rent"])
    XCTAssertFalse(titles.contains("Buy groceries"))
    XCTAssertFalse(titles.contains("Call dentist"))
  }

  func test_TC_SEARCH_002_partialTitleMatch() throws {
    let home = try launchWithSeededTasks(searchTasks)

    home.search("Buy")
    XCTAssertTrue(home.waitForVisibleTaskCount(2))

    let titles = home.visibleTaskTitles()
    XCTAssertTrue(titles.contains("Buy groceries"))
    XCTAssertTrue(titles.contains("Buy milk"))
    XCTAssertFalse(titles.contains("Call dentist"))
  }

  func test_TC_SEARCH_003_caseInsensitive() throws {
    let home = try launchWithSeededTasks(searchTasks)

    home.search("BUY GROCERIES")
    XCTAssertTrue(home.waitForVisibleTaskCount(1))

    XCTAssertTrue(home.isTaskVisible(titled: "Buy groceries"))
  }

  func test_TC_SEARCH_004_noMatchesShowsNoResultsCard() throws {
    let home = try launchWithSeededTasks(searchTasks)

    home.search("zzznomatch")
    XCTAssertTrue(home.waitForVisibleTaskCount(0))

    XCTAssertTrue(home.isNoResultsCardVisible())
    XCTAssertFalse(home.isEmptyStateVisible())
  }

  func test_TC_SEARCH_005_clearingSearchRestoresList() throws {
    let home = try launchWithSeededTasks(searchTasks)

    home.search("Buy")
    XCTAssertTrue(home.waitForVisibleTaskCount(2))

    home.clearSearch()
    XCTAssertTrue(home.waitForVisibleTaskCount(4))
    XCTAssertEqual(home.visibleTaskCount(), 4)
  }

  func test_TC_SEARCH_006_searchWithActiveStatusFilter() throws {
    let home = try launchWithSeededTasks([
      SeededTask(title: "Buy groceries", priority: "high"),
      SeededTask(title: "Buy milk", priority: "medium", completed: true),
      SeededTask(title: "Call dentist", priority: "low"),
    ])

    home.selectStatusFilter("open")
    home.search("Buy")
    XCTAssertTrue(home.waitForVisibleTaskCount(1))

    let titles = home.visibleTaskTitles()
    XCTAssertEqual(titles, ["Buy groceries"])
    XCTAssertFalse(titles.contains("Buy milk"))
    XCTAssertFalse(titles.contains("Call dentist"))
  }
}
