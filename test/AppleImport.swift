// Parse local vCards. Never opens CNContactStore or writes to Contacts.
import Foundation
import Contacts

let bytes = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
let cards = try CNContactVCardSerialization.contacts(with: bytes)
precondition(cards.count == 5)
precondition(cards[0].familyName == "林" && cards[0].givenName == "晓雨")
precondition(cards.flatMap { $0.phoneNumbers }.count == 4)
precondition(cards.flatMap { $0.emailAddresses }.count == 3)
print("Apple Contacts parsed all five cards, including the QP name.")
