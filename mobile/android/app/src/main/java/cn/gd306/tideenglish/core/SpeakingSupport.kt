package cn.gd306.tideenglish.core

internal object SpeakingSupport {
    private val cues = mapOf(
        "en" to "Try saying", "nb" to "Prøv å si", "es" to "Prueba a decir", "fr" to "Essaie de dire",
        "de" to "Versuch zu sagen", "it" to "Prova a dire", "pt" to "Tente dizer", "zh" to "试着说",
        "sr" to "Probaj da kažeš", "el" to "Δοκίμασε να πεις", "tl" to "Subukan mong sabihin",
        "nl" to "Probeer te zeggen", "ru" to "Попробуй сказать",
    )
    private val helpPrefixes = listOf(
        "how do i say", "how can i say", "i don t know how to say", "give me a starter",
        "can you give me a starter", "不太会用英语表达", "我不太会用英语表达", "不会用英语表达",
        "我不会用英语表达", "我不知道怎么说", "不知道怎么用英语说", "我不知道怎么用英语说",
        "能给我个开头", "可以给我个开头", "给我个开头",
    )
    private val separators = Regex("[^\\p{L}\\p{M}\\p{N}]+")

    fun cue(languageID: String): String = cues[languageID] ?: "Try saying"

    fun isHelpRequest(text: String): Boolean {
        val reply = normalized(text)
        return helpPrefixes.any {
            if (it.first().code < 128) reply == it || reply.startsWith("$it ")
            else reply.startsWith(it)
        }
    }

    fun isModeledReply(learner: Passage, assistant: Passage, languageID: String): Boolean {
        if (assistant.speaker != Speaker.assistant || learner.startMS - assistant.endMS >= 90_000) return false
        val starter = normalized(cue(languageID))
        val prompt = normalized(assistant.text)
        val reply = normalized(learner.text)
        return reply.isNotEmpty() && (prompt == "$starter $reply" || (languageID == "zh" && prompt == starter + reply))
    }

    private fun normalized(text: String): String = text.canonical().lowercase().replace(separators, " ").trim()
}
