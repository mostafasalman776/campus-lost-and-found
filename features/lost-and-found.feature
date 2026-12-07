Feature: Campus lost and found
  As a student on campus
  I want to post found items and claim lost ones
  So that belongings are returned to their rightful owners

  Background:
    Given the lost and found system is running
    And the following users exist:
      | name   | role    |
      | Sara   | student |
      | Omar   | student |
      | Admin  | admin   |

  Scenario: Student posts a found item with a verification question
    Given Sara is signed in as a student
    When she opens the "Post found item" page
    And she enters the item name "Blue water bottle"
    And she enters the location "Library, second floor"
    And she enters the verification question "What sticker is on the bottom?"
    And she enters the secret answer "Panda"
    And she submits the form
    Then the item "Blue water bottle" appears in the list of found items
    And the item shows the verification question
    And the item does not show the secret answer

  Scenario: Student claims an item with the correct answer
    Given a found item "Blue water bottle" with the verification question "What sticker is on the bottom?" and the answer "Panda"
    And Omar is signed in as a student
    When he opens the item "Blue water bottle"
    And he clicks "Claim this item"
    And he answers the verification question with "Panda"
    And he submits the claim
    Then the claim is created with the status "Pending"
    And Omar sees a message saying his claim is waiting for admin review

  Scenario: Student claims an item with a wrong answer
    Given a found item "Blue water bottle" with the verification question "What sticker is on the bottom?" and the answer "Panda"
    And Omar is signed in as a student
    When he opens the item "Blue water bottle"
    And he clicks "Claim this item"
    And he answers the verification question with "Dragon"
    And he submits the claim
    Then the claim is created with the status "Pending"
    And Omar sees a message saying his claim is waiting for admin review
    And the item "Blue water bottle" is still available to be claimed

  Scenario: Admin approves a pending claim
    Given Omar has a pending claim on the item "Blue water bottle"
    And Admin is signed in as an admin
    When Admin opens the list of pending claims
    And Admin approves Omar's claim on "Blue water bottle"
    Then the claim status changes to "Approved"
    And the item "Blue water bottle" is not yet marked as "Returned"
    And Omar is notified that his claim was approved

  Scenario: A returned item no longer appears in search
    Given the item "Blue water bottle" is marked as "Returned"
    And Sara is signed in as a student
    When she searches for "Blue water bottle"
    Then the search results do not include "Blue water bottle"
    And she sees a message saying no matching items were found
