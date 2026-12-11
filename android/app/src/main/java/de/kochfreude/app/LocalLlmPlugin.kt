package de.kochfreude.app

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import java.io.File
import java.io.FileNotFoundException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors
import org.json.JSONObject

@CapacitorPlugin(name = "LocalLlm")
class LocalLlmPlugin : Plugin() {
    private val executor = Executors.newSingleThreadExecutor()
    private val bundledModel = "models/Qwen2_0.5B_Instruct.litertlm"
    private val localModelName = "recipe-model.litertlm"
    // Pinned Hugging Face revision and Git LFS SHA-256 for this exact model.
    private val modelUrl = "https://huggingface.co/litert-community/Qwen2-0.5B-Instruct/resolve/0e209e163e1bc302c19d0fb67101e6ca2cdd1fcb/Qwen2_0.5B_Instruct.litertlm"
    private val modelSize = 647377840L
    private val modelSha256 = "0f01cc004b8eb62b92ba6be85ed05a248ba0d2f78af94c4949b313eccfb4c157"

    private fun localModel(): File = File(context.filesDir, localModelName)

    private fun progress(stage: String, percent: Int? = null) {
        notifyListeners("modelProgress", JSObject().put("stage", stage).put("progress", percent ?: JSONObject.NULL))
    }

    private fun digestHex(digest: ByteArray): String = digest.joinToString("") { "%02x".format(it.toInt() and 0xff) }

    private fun validModel(file: File): Boolean {
        if (!file.isFile || file.length() != modelSize) return false
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().buffered().use { input ->
            val buffer = ByteArray(64 * 1024)
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                digest.update(buffer, 0, count)
            }
        }
        return digestHex(digest.digest()) == modelSha256
    }

    private fun copyModel(input: InputStream, temp: File) {
        val digest = MessageDigest.getInstance("SHA-256")
        var total = 0L
        var lastPercent = -1
        progress("download", 0)
        temp.outputStream().use { output ->
            val buffer = ByteArray(64 * 1024)
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                total += count
                if (total > modelSize) throw IllegalStateException("Modelldatei ist größer als erwartet")
                output.write(buffer, 0, count)
                digest.update(buffer, 0, count)
                val percent = (total * 100 / modelSize).toInt()
                if (percent != lastPercent) {
                    progress("download", percent)
                    lastPercent = percent
                }
            }
            output.fd.sync()
        }
        if (total != modelSize || digestHex(digest.digest()) != modelSha256) {
            throw IllegalStateException("Modelldatei unvollständig oder Prüfsumme ungültig")
        }
    }

    private fun ensureModel(): File {
        val target = localModel()
        progress("verify")
        if (validModel(target)) return target
        val temp = File(context.filesDir, "$localModelName.part")
        // A previous interrupted download must never be treated as a finished model.
        if (temp.exists() && !temp.delete()) throw IllegalStateException("Temporäre Modelldatei kann nicht entfernt werden")
        try {
            val asset = try { context.assets.open(bundledModel) } catch (_: FileNotFoundException) { null }
            if (asset != null) {
                asset.use { copyModel(it, temp) }
            } else {
                val connection = (URL(modelUrl).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 30_000
                    readTimeout = 120_000
                    instanceFollowRedirects = true
                    requestMethod = "GET"
                }
                try {
                    connection.connect()
                    if (connection.responseCode != HttpURLConnection.HTTP_OK) {
                        throw IllegalStateException("Modell-Download HTTP ${connection.responseCode}")
                    }
                    connection.inputStream.use { copyModel(it, temp) }
                } finally {
                    connection.disconnect()
                }
            }
            // Same-directory rename commits only a fully verified file, atomically replacing an old partial.
            if (!temp.renameTo(target)) throw IllegalStateException("Modelldatei konnte nicht gespeichert werden")
            return target
        } finally {
            if (temp.exists()) temp.delete()
        }
    }

    @PluginMethod
    fun status(call: PluginCall) {
        executor.execute {
            try {
                val file = ensureModel()
                call.resolve(JSObject().put("ready", true).put("size", file.length()).put("name", localModelName))
            } catch (e: Exception) {
                progress("error")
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
                progress("initialization")
                engine = Engine(EngineConfig(modelPath = model.absolutePath))
                engine.initialize()
                val conversation = engine.createConversation()
                try {
                    progress("inference")
                    val response = conversation.sendMessage(prompt)
                    progress("complete")
                    call.resolve(JSObject().put("text", response.toString()).put("model", localModelName))
                } finally {
                    try { conversation.close() } catch (_: Exception) { }
                }
            } catch (e: Exception) {
                progress("error")
                call.reject("Lokale Rezeptanalyse fehlgeschlagen: ${e.message}", e)
            } finally {
                try { engine?.close() } catch (_: Exception) { }
            }
        }
    }
}
