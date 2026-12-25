"""`make alert`: sends one message by every way that is set, to see that it arrives."""

from __future__ import annotations

from app.enums import AlertKind
from app.modules.trainer.alerts import Alert
from app.modules.trainer.ways import ways_of
from app.settings import Settings
from app.support.answers import Texts


def main() -> int:
    settings = Settings.read()
    texts, ways = Texts(settings)(settings.alert_lang), ways_of(settings)
    if not ways:
        print("No way is set: fill ALERT_URL, or SMTP_URL and ALERT_MAIL, in docker/.env")
        return 1
    alert = Alert(AlertKind.RUN, "", texts["alert.test"], texts["alert.test.text"])
    for way in ways:
        way.send(alert.title, alert.text)
        print(f"{way.name.value}: sent")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
