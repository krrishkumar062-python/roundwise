# Roundwise

Roundwise is a voice-first mock interview coach for students and job seekers. Enter a role or subject in English, add optional job requirements, and choose a mixed, technical or behavioral interview.

## Start on Windows

1. Extract the ZIP if you have not already done so.
2. Double-click **Launch_Roundwise.bat**. It uses Python 3 and opens Chrome if installed. Keep the terminal open.
3. Try **Python developer**, **Student / Fresher**, **Mixed** and **3 questions**. Select **Preview voice** to check your speakers.
4. Start the interview. Allow microphone access and wait for **Listening**. A five-second pause sends your reply. Say “Repeat the question” or “Skip this question” as a full reply to control hands-free mode.
5. Pause the mic before editing a transcript. In Settings, change the English accent, voice, speed, delay or automatic sending. Use **Type instead** if speech is unavailable.
6. Review suggestions, listen to the feedback, retry weak answers, or print the report to PDF. Close the terminal to stop the local app.

To open the source, open the entire Roundwise folder in VS Code. From the terminal run `py -3 launch.py` on Windows or `python3 launch.py` on other systems. You can also open dist/index.html with Live Server. Simply double-clicking the HTML file may block JavaScript modules and speech permissions.

## Speech troubleshooting

Use a current desktop browser with speech recognition. Allow microphone access both for your browser in the OS and for this local site. Check the input device and a working internet connection. The browser may use an online speech service. If no voice is available, try another English voice or install an English speech pack in the OS. You can use typed mode without audio. Do not share confidential information.

## How it works

- The UI and the interview controller are in dist/app.js. dist/voice.js manages speech synthesis, mic handoff, speech recognition and pause detection. dist/orb.js draws the interviewer animation.
- dist/fields.js matches professional fields to cases. dist/coach.js combines a lightweight text classifier with rules and follow-up templates. For unlisted roles, add responsibilities and examples to improve specificity.
- dist/ai.js optionally uses a supported browser's built-in language model to customise questions and answer reviews. Settings shows its availability. No API keys are needed.
- The local classifier recognises answer components such as a situation, personal action, reasoning and results. It was trained on 108 short illustrative clauses. It can miss valid wording. It does not grade technical correctness, accents, confidence or employment suitability.
- The app does not store recordings. Text history and settings stay in browser storage on the current origin. History is limited to 15 sessions. Delete unwanted interviews from History or turn off saving in Settings. A different browser, site or port has separate storage.

## Development and checks

Python 3.9+ runs the local launcher with the standard library. Run `python launch.py --check` for a short loopback server check. Run `node --test tests/*.test.mjs` with Node 22+ for automated tests, including simulated speech events. No npm installation is needed. Real microphone and speaker behaviour depends on the device.

For optional retraining only, install scikit-learn and NumPy in a development environment and run `python tools/train.py` to rebuild dist/weights.js. The included weights are ready to use. Extend the field catalogue by adding entries in dist/fields.js.

The bundled Latin subset of Inter is distributed under the SIL Open Font License. See dist/OFL.txt.
