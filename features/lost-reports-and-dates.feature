Feature: Lost reports and the date filter
  As a student on campus
  I want to report what I lost and narrow the feed by date
  So that I can find my belongings faster

  Scenario: A lost report needs no photo and no verification question
    Given Mona reports losing "Black wallet" without a photo
    Then "Black wallet" is listed under lost reports
    And "Black wallet" is not listed under found items

  Scenario: A closed lost report leaves the feed
    Given Mona reports losing "Black wallet" without a photo
    When Mona says she got "Black wallet" back
    Then "Black wallet" is not listed under lost reports

  Scenario: A found item cannot be posted without a verification question
    When Mona posts the found item "Silver keys" without a verification question
    Then the post is refused with "Add a verification question and its answer."

  Scenario: A finder cannot mark a found item as returned
    Given Mona found "Silver keys" on "2026-12-02" in "Keys"
    When Mona tries to mark "Silver keys" as returned herself
    Then the post is refused with "Only Student Affairs can do that."
    And "Silver keys" is listed under found items

  Scenario: Filter found items between two dates
    Given Mona found "Old umbrella" on "2026-11-20" in "Other"
    And Mona found "Silver keys" on "2026-12-02" in "Keys"
    And Mona found "Red scarf" on "2026-12-05" in "Clothing"
    When the feed is filtered from "2026-12-01" to "2026-12-04"
    Then the feed shows only "Silver keys"

  Scenario: A start date alone combines with the category filter
    Given Mona found "Old umbrella" on "2026-11-20" in "Other"
    And Mona found "Silver keys" on "2026-12-02" in "Keys"
    And Mona found "Red scarf" on "2026-12-05" in "Clothing"
    When the feed is filtered from "2026-12-01" in category "Clothing"
    Then the feed shows only "Red scarf"
