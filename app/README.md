# MMI, the app for iPhone and Android

One app with two halves (black, with the gauge as its icon):

- **Look** is the customizer, the same page as on the web, inside the app (`web/`). In the car it connects to the Wi-Fi card's script with the PIN; at home it builds a look with the files
  from one's own backup. Why an app: a browser runs a page that comes from the car (plain http) slowly, on an iPhone without its JavaScript compiler.
- **Engine values** takes values that the MMI does not hear of (intake air, coolant, engine oil, ignition timing, voltage) from an OBD adapter to the page *Performance* of the own menus.

There are no Audi files in it. Started as two apps (the customizer for the iPhone, and MMI OBD).

## Look

**The customizer in both apps** has the phone's own controls (`ios/Sources/Look.swift`; on Android `Customizer.java` and `Controls.java`). The page of `web/` still draws the car and builds the files, but only its canvas is seen: `Shared/native.js` goes into it,
says as JSON which settings there are and how far it is, and takes the choices back. A new setting of the page has to be added there; `tests/test_native.mjs` says so. `Shared/tools.js` is the same for the Tools page (`ios/Sources/Tools.swift`, `Tools.java`). The pictures of the rims in `Shared/rims/` are made
by `tools/make_rim_pictures.mjs`. By touch in the simulator: `ios/UITests/Touch.swift`, `xcodebuild test` with `TEST_RUNNER_FILES` (Audi's files, commas between them) or `TEST_RUNNER_PIN` and `TEST_RUNNER_ADDRESS` of a running
`wifi_card/server.py`.

**Updates:** one version for the app and the page in it. The app asks GitHub for a newer release that has its APK or IPA. On Android it loads the APK, compares its checksum and hands it to
Android, which asks and only takes one signed with the same key. iOS does not let an app replace itself: there the button opens the release. (Up to v1.10-beta11 the page was updated
alone. `ios/needs.txt` and `android/needs.txt` say 2, so that those apps ask for the new app instead. They have to stay.) A card older than the app is brought up to date along with the next look
(`web/data/card.json`).

Android's web view does not hand over what a page sends, so there the app has a small server of its own (`Site.java`): only on the phone itself, and only for the app's page, which has a key.

## Engine values

    adapter in the car  --Bluetooth-->  phone  --the MMI's Wi-Fi-->  Performance

- It only reads: standard questions (service 01), a few of Audi's own that read too (service 22: the oil temperature from the
  instruments, boost and torque from the engine, where the standard values lack them; numbers from the open collection OBDb), and what sets the adapter up. Nothing else.
- Only the app asks the adapter. The MMI believes it speaks with an ELM327, but is answered by the app (`Engine.pass`). Before, both asked: finding the car can take longer than the MMI waits, and
  they kept starting each other anew (seen in an A4 B9 with an iCar Pro).
- Gearbox and engine may both answer. The engine is asked at its own address (11 and 29 bit); if it does not answer there, what everybody says is put together.
- The phone calls the MMI on UDP 49153 to 49162, only in the MMI's own Wi-Fi (10.173.189.x); the MMI then connects to the phone on TCP 35000.
- A recording (`Recording.java`, `Core/…/Recording.swift`) keeps a row for every value that comes between start and stop, as CSV. While it runs, three of four questions are for engine speed, torque, boost and
  air mass, or how full the cylinders are where there is no air mass (an S3). Speed, air mass and filling are asked for only then, and the MMI is not told of them.
- No car tells its power, so the app asks for the engine speed right after the torque and works it out. The own menus from v1.11 on get both together (`ATMMIT`), and the fuel used (`ATMMIF`: told by the engine, `22111A` and others, else an estimate) where
  the instruments do not tell it. These two questions are only for the app, a real adapter never gets them; with an older app or older menus everything works as before.
- With the car parked and the app in the background nothing is sent to the car, and after ten minutes nothing at all.
- Adapters with Bluetooth LE, on Android those with classic Bluetooth too. Tried in a car so far: an iCar Pro BLE in an A4 B9 with an iPhone.

The customizer switches the page on: *OBD values in Performance*, below *Install own menus* (from v1.10-beta9). It lays `obd.txt` with `auto` beside the menus.

## Building

**iPhone** (`ios/`, and `Core/`, the engine values without a screen): `cd app/ios && xcodegen && open MMICustomizer.xcodeproj`, choose your team under *Signing & Capabilities*, run. With a free Apple
account the app works for seven days. `cd app/Core && swift run obdtry demo 35000 60` tries `Core` on a Mac.

**Android** (`android/`, Android 8 or newer): plain Java without libraries. `android/build.sh` makes `build/MMI-App-VERSION.apk` with nothing but Android's SDK and a JDK. `android/test/` has a trial for
a computer.
