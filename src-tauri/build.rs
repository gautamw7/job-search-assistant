fn main() {
    // Used by backend.rs for the dev-layout Tectonic name; never a literal triple.
    println!(
        "cargo:rustc-env=TARGET_TRIPLE={}",
        std::env::var("TARGET").unwrap()
    );
    tauri_build::build()
}
