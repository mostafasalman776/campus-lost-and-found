Feature: Claim a found item
  As a student who lost an item
  I want to claim it by answering the owner's verification question
  So that Student Affairs can approve my claim and mark the item as returned

  Scenario: Correct answer submits the claim for approval
    Given a found item "Blue Backpack" is posted with a verification question
    And I am logged in as a student who did not post the item
    When I answer the verification question correctly
    And I submit my claim
    Then my claim is submitted for Student Affairs approval
    And the claim status is "Pending"

  Scenario: An item with an approved claim cannot be claimed again
    Given a found item "Blue Backpack" already has an approved claim
    And I am logged in as another student
    When I try to claim "Blue Backpack"
    Then my claim is not accepted
    And I see a message that this item has already been claimed

  Scenario: A returned item no longer appears in search results
    Given a found item "Blue Backpack" has an approved claim
    And I am logged in as a Student Affairs admin
    When I mark "Blue Backpack" as returned
    And a student searches the feed for "Blue Backpack"
    Then "Blue Backpack" does not appear in the search results
