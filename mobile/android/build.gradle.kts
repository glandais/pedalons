allprojects {
    repositories {
        google()
        // Flutter's engine is on Google's own storage, the repository its plugin adds after these.
        // Asking Maven Central for it first only earned a 404, until it answered 429 to a CI
        // runner and failed the build (docs/LEDGER_*.md MOB-37).
        mavenCentral { content { excludeGroup("io.flutter") } }
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
subprojects {
    project.evaluationDependsOn(":app")
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
