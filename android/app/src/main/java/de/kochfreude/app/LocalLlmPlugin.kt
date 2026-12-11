package de.kochfreude.app

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

@CapacitorPlugin(name = "LocalLlm")
class LocalLlmPlugin : Plugin() {
    private val executor = Executors.newSingleThreadExecutor()
    private val bundledModel = "models/Qwen2_0.5B_Instruct.litertlm"
    private val localModelName = "recipe-model.litertlm"
    private val modelUrl = "https://huggingface.co/litert-community/Qwen2-0.5B-Instruct/resolve/main/Qwen2_0.5B_Instruct.litertlm"

    private fun localModel(): File = File(context.filesDir, localModelName)

    private fun ensureModel(): File {
        val target = localModel()
        if (!target.exists() || target.length() == 0L) {
            try {
                context.assets.open(bundledModel).use { input ->
                    target.outputStream().use { output -> input.copyTo(output) }
                }
            } catch (_: Exception) {
                val connection = (URL(modelUrl).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 30_000
                    readTimeout = 120_000
                    instanceFollowRedirects = true
                    requestMethod = "GET"
                }
                connection.connect()
                if (connection.responseCode !in 200..299) {
                    throw IllegalStateException("Modell-Download HTTP ${connection.responseCode}")
                }
                connection.inputStream.use { input ->
                    target.outputStream().use { output -> input.copyTo(output) }
                }
                connection.disconnect()
            }
        }
        return target
    }

    @PluginMethod
    fun status(call: PluginCall) {
        executor.execute {
            try {
                val file = ensureModel()
                val result = JSObject()
                    .put("ready", file.exists() && file.length() > 0)
                    .put("size", file.length())
                    .put("name", localModelName)
                call.resolve(result)
            } catch (e: Exception) {
                call.reject("Lokales Modell konnte nicht vorbereitet werden: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun analyzeRecipe(call: PluginCall) {
        val prompt = call.getString("prompt")
        if (prompt.isNullOrBlank()) {
            call.reject("Kein Rezepttext übergeben.")
            return
        }
        executor.execute {
            var engine: Engine? = null
            try {
                val model = ensureModel()
                engine = Engine(EngineConfig(modelPath = model.absolutePath))
                engine.initialize()
                val conversation = engine.createConversation()
                val response = conversation.sendMessage(prompt)
                call.resolve(JSObject().put("text", response.toString()).put("model", localModelName))
            } catch (e: Exception) {
                call.reject("Lokale Rezeptanalyse fehlgeschlagen: ${e.message}", e)
            } finally {
                try { engine?.close() } catch (_: Exception) { }
            }
        }
    }
}
