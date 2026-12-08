import { ANDROID_PLATFORM_LIMITATIONS } from '../safelock/checklistData';

export function PlatformNotesView() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Android Platform Constraints & Build Guide
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
          Clear engineering notes on what Android enforces for offline app lockers and how SafeLock handles each OS constraint.
        </p>
      </div>

      {/* Build & Open Instructions */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
          Opening and building on a real Android phone
        </h2>
        <ol className="list-decimal list-inside space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <li>
            Click <strong className="font-semibold text-slate-900 dark:text-white">Download Android ZIP</strong> and extract the <code className="font-mono text-xs">SafeLock</code> folder.
          </li>
          <li>
            Open the extracted folder in Android Studio Ladybug (2024.2+) with JDK 17 and Android SDK 35 installed.
          </li>
          <li>
            Connect a physical Android 8.0+ (API 26–35) phone via USB debugging and run <code className="font-mono text-xs">:app</code>.
          </li>
          <li>
            Complete PIN setup and grant Usage Access, Display Over Other Apps, Notifications, and Battery Optimisation exemption.
          </li>
        </ol>
      </section>

      {/* Limitations List */}
      <section className="border border-slate-200 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {ANDROID_PLATFORM_LIMITATIONS.map((item) => (
          <div key={item.topic} className="p-5 space-y-1.5">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {item.topic}
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                · {item.severity}
              </span>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {item.detail}
            </p>
            <p className="text-xs text-blue-800 dark:text-blue-300 pt-1 leading-relaxed">
              <span className="font-semibold">SafeLock handling:</span> {item.mitigation}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
