import { useEffect, useState } from "react";

export function Distribution() {
  const [message, setMessage] = useState("Preparing offline access…");
  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      setMessage("Offline access unavailable");
      return;
    }
    const workers = navigator.serviceWorker;
    const script = new URL("./sw.js", document.baseURI).href;
    const controlsThisRelease = () => workers.controller?.scriptURL === script;
    const ready = () => {
      if (controlsThisRelease()) setMessage("Ready for offline use");
    };
    ready();
    workers.addEventListener("controllerchange", ready);
    workers.register(script).then(registration => {
      const installing = registration.installing;
      installing?.addEventListener("statechange", () => {
        if (installing.state === "redundant" && !controlsThisRelease())
          setMessage("Offline download incomplete. Reload to retry.");
      });
    }).catch(() => setMessage("Offline access unavailable"));
    return () => workers.removeEventListener("controllerchange", ready);
  }, []);
  return <footer className="distribution"><span aria-live="polite">{message}</span><a href="./notices/index.html">Licenses and sources</a></footer>;
}
