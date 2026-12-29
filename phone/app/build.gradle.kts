import java.net.URI

plugins {
    id("com.android.application")
}

/** The board's own file, so whoever has made a board has nothing to fill in. */
val secretsFile = rootDir.resolve("../board/secrets.yaml")

fun secret(name: String): String {
    if (!secretsFile.exists()) {
        throw GradleException("board/secrets.yaml is missing. Copy board/secrets.example.yaml to it and fill in pi_address and board_secret.")
    }
    val line = Regex("""^$name:\s*(?:"([^"\\]*)"|'([^']*)'|([^"'\s#]\S*))\s*(?:#.*)?$""")
    val found = secretsFile.readLines().firstNotNullOfOrNull { line.find(it) }?.groupValues?.drop(1)?.firstOrNull { it.isNotEmpty() }
    return found ?: throw GradleException("board/secrets.yaml has no $name, or not on one line in quotes.")
}

/** By the board's rule: https and no path. Plain http only inside the home, for tests: it shows the secret to the network. */
fun piAddress(): String {
    val address = URI(secret("pi_address"))
    if (address.host == null || !address.path.isNullOrBlank() && address.path != "/" || address.query != null) {
        throw GradleException("pi_address must be without a path, like https://pi.example.com")
    }
    val atHome = Regex("""(10|127|192\.168|172\.(1[6-9]|2\d|3[01]))\.[\d.]+""").matches(address.host)
    if (address.scheme != "https" && !(address.scheme == "http" && atHome)) {
        throw GradleException("pi_address must start with https://")
    }
    return "${address.scheme}://${address.authority}"
}

fun quoted(text: String) = "\"" + text.replace("\\", "\\\\").replace("\"", "\\\"") + "\""

android {
    namespace = "aisroilov.health.phone"
    compileSdk = 36

    defaultConfig {
        applicationId = "aisroilov.health.phone"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1"
        val pi = piAddress()
        buildConfigField("String", "PI_ADDRESS", quoted(pi))
        buildConfigField("String", "BOARD_SECRET", quoted(secret("board_secret")))
        manifestPlaceholders["cleartext"] = pi.startsWith("http://")
    }

    buildFeatures.buildConfig = true

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            // This Mac's own debug key: it stays the same, so a later build installs over an earlier one
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}

dependencies {
    testImplementation("junit:junit:4.13.2")
}
