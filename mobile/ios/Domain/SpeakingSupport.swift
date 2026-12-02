import Foundation

enum SpeakingSupport {
    private static let cues = [
        "en": "Try saying", "nb": "Prøv å si", "es": "Prueba a decir", "fr": "Essaie de dire",
        "de": "Versuch zu sagen", "it": "Prova a dire", "pt": "Tente dizer", "zh": "试着说",
        "sr": "Probaj da kažeš", "el": "Δοκίμασε να πεις", "tl": "Subukan mong sabihin",
        "nl": "Probeer te zeggen", "ru": "Попробуй сказать"
    ]
    private static let helpPrefixes = [
        "how do i say", "how can i say", "i don t know how to say", "give me a starter",
        "can you give me a starter", "不太会用英语表达", "我不太会用英语表达", "不会用英语表达",
        "我不会用英语表达", "我不知道怎么说", "不知道怎么用英语说", "我不知道怎么用英语说",
        "能给我个开头", "可以给我个开头", "给我个开头"
    ]

    static func cue(_ languageID: String) -> String { cues[languageID] ?? "Try saying" }

    static func isHelpRequest(_ text: String) -> Bool {
        let reply = normalized(text)
        return helpPrefixes.contains {
            $0.first?.isASCII == true ? reply == $0 || reply.hasPrefix($0 + " ") : reply.hasPrefix($0)
        }
    }

    static func isModeledReply(_ learner: Passage, after assistant: Passage, languageID: String) -> Bool {
        guard assistant.speaker == .assistant, learner.startMS - assistant.endMS < 90_000 else { return false }
        let starter = normalized(cue(languageID))
        let prompt = normalized(assistant.text)
        let reply = normalized(learner.text)
        return !reply.isEmpty && (prompt == starter + " " + reply || (languageID == "zh" && prompt == starter + reply))
    }

    private static func normalized(_ text: String) -> String {
        text.lowercased().split { !($0.isLetter || $0.isNumber) }.joined(separator: " ")
    }
}
