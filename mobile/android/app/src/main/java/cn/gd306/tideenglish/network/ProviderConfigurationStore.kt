package cn.gd306.tideenglish.network

import android.content.Context
import cn.gd306.tideenglish.core.ModelProvider
import cn.gd306.tideenglish.core.ModelRoutingSelection
import cn.gd306.tideenglish.core.ProviderConfiguration
import kotlinx.serialization.json.Json

class ProviderConfigurationStore(context: Context) {
    private val preferences = context.applicationContext.getSharedPreferences("tide_provider_configuration", Context.MODE_PRIVATE)

    fun read(): ModelRoutingSelection {
        val catalog = preferences.getString("catalog.v1", null)
        if (catalog != null) return runCatching { Json.decodeFromString<ModelRoutingSelection>(catalog) }
            .getOrElse { ModelRoutingSelection(emptyList(), "") }
        val legacy = preferences.getString("selection", null)?.let {
            runCatching { Json.decodeFromString<ProviderConfiguration>(it).validated() }
                .getOrElse { ProviderConfiguration(ModelProvider.CUSTOM) }
        } ?: ProviderConfiguration()
        return ModelRoutingSelection.migrate(legacy)
    }

    fun save(selection: ModelRoutingSelection) {
        check(preferences.edit().putString("catalog.v1", Json.encodeToString(ModelRoutingSelection.serializer(), selection)).commit()) {
            "The model catalog couldn't be saved."
        }
    }
}
