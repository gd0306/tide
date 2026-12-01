package cn.gd306.tideenglish.ui

import android.view.WindowManager
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.semantics.password
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogWindowProvider
import cn.gd306.tideenglish.R
import cn.gd306.tideenglish.TideEnglishViewModel
import cn.gd306.tideenglish.core.*

@Composable
internal fun modelPurposeLabel(purpose: ModelPurpose) = tideStringResource(when (purpose) {
    ModelPurpose.DEFAULT -> R.string.model_route_default
    ModelPurpose.VOICE -> R.string.model_route_voice
    ModelPurpose.VOCABULARY -> R.string.model_route_vocabulary
})

@Composable
internal fun ModelPurposeChoice(vm: TideEnglishViewModel, purpose: ModelPurpose, tag: String) {
    val routing = vm.modelRouting
    val selectedID = routing.selectedID(purpose)
    val unavailable = tideStringResource(R.string.model_route_unavailable)
    val follow = tideStringResource(R.string.model_route_follow, routing.resolve(ModelPurpose.DEFAULT)?.label ?: unavailable)
    val options = routing.profiles.map { it.id to it.label }.let {
        if (purpose == ModelPurpose.DEFAULT) it else listOf("" to follow) + it
    }
    val value = if (selectedID == null) follow else routing.resolve(purpose)?.label ?: unavailable
    SettingsChoiceRow(modelPurposeLabel(purpose), value, selectedID.orEmpty(), options, tag,
        !vm.isRunning && routing.profiles.isNotEmpty()) { vm.chooseModel(purpose, it.ifEmpty { null }) }
}

@Composable
internal fun ModelRouteSetup(vm: TideEnglishViewModel, purpose: ModelPurpose, onReview: () -> Unit) {
    val model = vm.allowedConfiguration(purpose)
    val label = vm.modelRouting.resolve(purpose)?.label.orEmpty()
    if (model != null && vm.hasScopedConsent(purpose) && vm.hasModelKey(model)) return
    when {
        model == null -> Text(tideStringResource(R.string.model_route_unavailable), style = MaterialTheme.typography.bodySmall)
        !vm.hasScopedConsent(purpose) -> {
            Text(tideStringResource(R.string.model_route_consent, label), style = MaterialTheme.typography.bodySmall)
            TideEnglishTextButton(onClick = onReview) { Text(tideStringResource(R.string.model_route_review)) }
        }
        else -> Text(tideStringResource(R.string.model_route_missing_key, label), style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
fun ModelConfigurationDialog(vm: TideEnglishViewModel, onDismiss: () -> Unit, onSaved: () -> Unit = onDismiss,
                             initialPurpose: ModelPurpose = ModelPurpose.DEFAULT) {
    val initial = remember { vm.modelRouting.resolve(initialPurpose) }
    var profileID by remember { mutableStateOf(initial?.id) }
    var provider by remember { mutableStateOf(initial?.configuration?.provider ?: ModelProvider.OPENAI) }
    var model by remember { mutableStateOf(initial?.configuration?.model ?: provider.defaultModel) }
    var baseURL by remember { mutableStateOf(initial?.configuration?.baseURL ?: provider.defaultBaseURL) }
    var voiceMode by remember { mutableStateOf(initial?.voiceMode ?: VoiceMode.AUTOMATIC) }
    var key by remember { mutableStateOf("") }
    var error by remember { mutableStateOf(false) }
    var confirmingRemoval by remember { mutableStateOf(false) }
    fun editProfile(profile: SavedModelProfile?) {
        profileID = profile?.id
        provider = profile?.configuration?.provider ?: ModelProvider.OPENAI
        model = profile?.configuration?.model ?: provider.defaultModel
        baseURL = profile?.configuration?.baseURL ?: provider.defaultBaseURL
        voiceMode = profile?.voiceMode ?: VoiceMode.AUTOMATIC
        key = ""; error = false
    }
    Dialog(onDismissRequest = { key = ""; onDismiss() }) {
        val view = LocalView.current
        DisposableEffect(view) {
            val window = (view.parent as? DialogWindowProvider)?.window
            val secure = (window?.attributes?.flags?.and(WindowManager.LayoutParams.FLAG_SECURE) ?: 0) != 0
            window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
            onDispose { if (!secure) window?.clearFlags(WindowManager.LayoutParams.FLAG_SECURE) }
        }
        Surface(shape = MaterialTheme.shapes.large) {
            Column(Modifier.padding(22.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Text(uiText("Model & API key", "模型与 API 密钥"), style = MaterialTheme.typography.headlineSmall)
                ModelPurposeChoice(vm, ModelPurpose.DEFAULT, "current-model")
                val current = vm.modelRouting.profiles.firstOrNull { it.id == profileID }
                val add = tideStringResource(R.string.model_catalog_add)
                SettingsChoiceRow(tideStringResource(R.string.model_catalog_edit), current?.label ?: add, profileID.orEmpty(),
                    vm.modelRouting.profiles.map { it.id to it.label } + ("" to add), "configured-model", !vm.isRunning) { id ->
                    editProfile(vm.modelRouting.profiles.firstOrNull { it.id == id })
                }
                val draft = ProviderConfiguration(provider, model, baseURL)
                if (vm.modelPolicy.restricted) {
                    val choices = vm.modelPolicy.chatChoices
                    if (choices.isEmpty()) {
                        Text(uiText("No models are available in this release.", "此版本没有可用模型。"))
                    } else if (current != null && current.configuration !in choices) {
                        Text(uiText("Your saved model is unavailable in this release. Choose an available model to update it.",
                            "此版本无法使用已保存的模型。请选择可用模型以更新设置。"))
                    }
                    if (choices.isNotEmpty()) {
                        fun label(option: ProviderConfiguration) = "${option.provider.displayName} · ${option.model}" +
                            if (option.provider == ModelProvider.CUSTOM) " · ${option.baseURL}" else ""
                        val index = choices.indexOf(draft)
                        SettingsChoiceRow(uiText("Chat model", "聊天模型"), choices.getOrNull(index)?.let(::label) ?: uiText("Select model", "选择模型"),
                            index.toString(), choices.mapIndexed { i, value -> i.toString() to label(value) }, "model-provider", !vm.isRunning) {
                            val selected = choices[it.toInt()]
                            provider = selected.provider
                            model = selected.model
                            baseURL = selected.baseURL
                            key = ""; error = false
                        }
                    }
                } else {
                    SettingsChoiceRow(uiText("Provider", "服务商"), provider.displayName, provider.name,
                        ModelProvider.entries.map { it.name to it.displayName }, "model-provider", !vm.isRunning) { selected ->
                        provider = ModelProvider.valueOf(selected)
                        model = provider.defaultModel
                        baseURL = provider.defaultBaseURL
                        key = ""; error = false
                    }
                    TideEnglishTextField(model, { model = it.take(200); error = false }, label = { Text(uiText("Chat model", "聊天模型")) }, enabled = !vm.isRunning,
                        modifier = Modifier.fillMaxWidth().testTag("model-name"), singleLine = true)
                    if (provider == ModelProvider.CUSTOM) TideEnglishTextField(baseURL, { baseURL = it.take(2048); key = ""; error = false },
                        label = { Text(uiText("HTTPS base URL", "HTTPS 基础地址")) }, enabled = !vm.isRunning, modifier = Modifier.fillMaxWidth().testTag("model-base-url"), singleLine = true)
                }
                Text(uiText("Keys stay encrypted on this device. Each provider and custom endpoint has its own key.", "密钥仅加密保存在此设备。每个服务商和自定义地址使用独立密钥。"), style = MaterialTheme.typography.bodySmall)
                TideEnglishTextField(key, { key = it.take(4096) }, label = { Text(uiText("New API key (optional)", "新 API 密钥（可选）")) },
                    visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, autoCorrectEnabled = false), enabled = !vm.isRunning,
                    modifier = Modifier.fillMaxWidth().testTag("api-key-input").semantics { password() }, singleLine = true)
                if (error) Text(uiText("Check the model, HTTPS endpoint and key, then try again.", "请检查模型、HTTPS 地址和密钥后重试。"), color = MaterialTheme.colorScheme.error)
                if (vm.hasModelKey(draft))
                    TideEnglishTextButton(onClick = { vm.deleteKey(draft); key = "" }, enabled = !vm.isRunning) { Text(uiText("Remove saved key", "移除已保存密钥")) }
                if (current != null && vm.modelRouting.profiles.size > 1)
                    TideEnglishTextButton(onClick = { confirmingRemoval = true }, enabled = !vm.isRunning,
                        modifier = Modifier.testTag("remove-configured-model")) { Text(tideStringResource(R.string.model_catalog_remove)) }
                val automatic = tideStringResource(R.string.model_voice_automatic)
                val device = tideStringResource(R.string.model_voice_device)
                SettingsChoiceRow(tideStringResource(R.string.model_voice_mode), if (voiceMode == VoiceMode.DEVICE) device else automatic,
                    voiceMode.name, listOf(VoiceMode.AUTOMATIC.name to automatic, VoiceMode.DEVICE.name to device),
                    "model-voice-mode", !vm.isRunning) { voiceMode = VoiceMode.valueOf(it) }
                val native = SavedModelProfile(profileID.orEmpty(), draft, voiceMode).nativeVoiceRecipient(vm.modelPolicy)
                Text(if (native == null) tideStringResource(R.string.model_voice_local)
                    else tideStringResource(R.string.model_voice_native, native.model ?: tideStringResource(R.string.model_voice_glm), native.endpoint, draft.model),
                    style = MaterialTheme.typography.bodySmall)
                Column(Modifier.fillMaxWidth()) {
                    TideEnglishTextButton(modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp).testTag("model-config-cancel"), onClick = { key = ""; onDismiss() }) { Text(uiText("Cancel", "取消")) }
                    Button(modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp).testTag("model-config-save"), enabled = !vm.isRunning && (!vm.modelPolicy.restricted || draft in vm.modelPolicy.chatChoices), onClick = {
                        runCatching {
                            val configuration = ProviderConfiguration(provider, model.trim(), baseURL.trim()).validated()
                            check(vm.saveModelProfile(profileID, configuration, voiceMode, key.trim()))
                        }.onSuccess { key = ""; onSaved() }.onFailure { error = true }
                    }) { Text(uiText("Save", "保存")) }
                }
            }
        }
    }
    if (confirmingRemoval) vm.modelRouting.profiles.firstOrNull { it.id == profileID }?.let { profile ->
        val before = vm.modelRouting
        val after = before.remove(profile.id)
        val effects = buildList {
            if (before.defaultID == profile.id) add(tideStringResource(R.string.model_catalog_replacement,
                after.resolve(ModelPurpose.DEFAULT)?.label.orEmpty()))
            for (purpose in listOf(ModelPurpose.VOICE, ModelPurpose.VOCABULARY)) {
                val reference = before.selectedID(purpose)
                if (reference == profile.id) add(tideStringResource(R.string.model_catalog_reset_use, modelPurposeLabel(purpose)))
                else if (reference == null && before.defaultID == profile.id) {
                    add(tideStringResource(R.string.model_catalog_follow_change, modelPurposeLabel(purpose)))
                }
            }
        }
        AlertDialog(onDismissRequest = { confirmingRemoval = false },
            title = { Text(tideStringResource(R.string.model_catalog_remove)) },
            text = { Text(if (effects.isEmpty()) tideStringResource(R.string.model_catalog_remove_unused, profile.label)
                else tideStringResource(R.string.model_catalog_remove_message, effects.joinToString("\n"))) },
            confirmButton = { TideEnglishTextButton(onClick = {
                if (vm.removeModelProfile(profile.id)) editProfile(vm.modelRouting.resolve(initialPurpose))
                confirmingRemoval = false
            }) { Text(tideStringResource(R.string.model_catalog_remove)) } },
            dismissButton = { TideEnglishTextButton(onClick = { confirmingRemoval = false }) { Text(uiText("Cancel", "取消")) } })
    }
}
