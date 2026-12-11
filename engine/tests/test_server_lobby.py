"""The generator page's lobby routes: joining builds the host's track from its code, checks it and drives."""
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
import server  # noqa: E402
from app import lobby, lobbydigest, lobbyfresh, multiplayer, trackcode  # noqa: E402

ID = "0f1e2d3c-4b5a-4697-8877-665544332211"
CURRENT = {"version": "0.9.0", "overture": "2026-11-18.0", "osm": "etag-2"}
CODE = trackcode.encode({"points": [[47.0, 12.8], [47.01, 12.81]], "width": 100, "title": "Pass",
                         "track_version": "0.9.0"})
TICKET = {"host": "203.0.113.5", "port": 9600, "password": "acs-secret-1", "car": "bmw_m3_e30",
          "track": "m2l_pass", "conditions": {"kind": "dry", "intensity": "light", "season": "summer",
                                              "airTemperature": 20, "roadTemperature": 26, "windSpeed": 0,
                                              "windDirection": 0, "fog": False},
          "laps": None, "kind": "route", "name": "Bob"}


def view(**over):
    """The site's view of a lobby Bob has joined."""
    return {"id": ID, "track": "m2l_pass", "title": "Pass", "kind": "route", "version": "0.9.0",
            "overture": "2026-11-18.0", "osm": "etag-2", "members": [], "starts": 0, "you": "member",
            "info": {"code": CODE, "checksum": "a" * 64}, "ticket": None, **over}


class LobbyRoutes(unittest.TestCase):
    def setUp(self):
        tmp = self.enterContext(tempfile.TemporaryDirectory())
        self.ac = Path(tmp, "ac")
        (self.ac / "content" / "tracks").mkdir(parents=True)
        (self.ac / "acs.exe").write_bytes(b"")
        self.answers = {ID: view()}
        self.posted = []
        self.feed = mock.Mock()
        self.frame = {"grid": None, "grid_age_s": None, "state": "open", "silent_s": 0,
                      "ready": {"lobbies", "lobby"}, "lobbies": [], "lobby": None}
        self.feed.snapshot.side_effect = lambda: {**self.frame, "lobby": self.answers.get("own", self.answers[ID])}
        self.enterContext(mock.patch.object(server, "feed", self.feed, create=True))
        self.get = self.enterContext(mock.patch.object(multiplayer, "site_get", create=True,
                                     side_effect=lambda path: self.answers[path.removeprefix("lobbies/")]))

        def site(path, fields=None, method=None):
            if fields is not None:
                self.posted.append((path, fields))
                return {}
            raise AssertionError(f"Unexpected site GET {path}")
        for obj, name, value in ((server, "job", {"state": "idle", "progress": None}),
                                 (server, "lobby_member", {"id": None, "state": None, "checksum": None, "track": None}),
                                 (server.settings, "ac_path", lambda: str(self.ac)),
                                 (lobby, "request", site),
                                 (lobbyfresh, "current_data", lambda refresh: dict(CURRENT)),
                                 (multiplayer, "driver", lambda path: "Bob")):
            self.enterContext(mock.patch.object(obj, name, value))
        self.enterContext(mock.patch.object(lobby, "report", create=True,
                          side_effect=lambda lobby_id, fields: site(f"{lobby_id}/state", fields)))
        self.build = self.enterContext(mock.patch.object(server, "start_build", return_value=(200, {"ok": True})))

    def track(self, checksum):
        folder = self.ac / "content" / "tracks" / "m2l_pass"
        (folder / "data").mkdir(parents=True, exist_ok=True)
        (folder / "m2l_pass.kn5").write_bytes(b"sc6969")
        return mock.patch.object(lobbydigest, "driving_checksum", return_value=checksum)

    def request(self, path, body=None, host="localhost", content_type="application/json"):
        handler = object.__new__(server.Handler)
        data = json.dumps(body).encode() if body is not None else b""
        handler.path, handler.command = path, "GET" if body is None else "POST"
        handler.headers = {"Host": host, "Content-Type": content_type, "Content-Length": str(len(data))}
        handler.rfile, handler.wfile = io.BytesIO(data), io.BytesIO()
        handler.send_response, handler.send_header, handler.end_headers = mock.Mock(), mock.Mock(), mock.Mock()
        getattr(handler, "do_" + handler.command)()
        return handler.send_response.call_args.args[0], json.loads(handler.wfile.getvalue())

    def test_lobby_picker_omits_editor_saves_and_keeps_unedited_builds(self):
        for name, recipe in (("original", {}), ("overwritten", {"source": "base"}),
                             ("saved_copy", {"source": "base"})):
            folder = self.ac / "content/tracks" / name
            (folder / "data").mkdir(parents=True)
            server.mytracks.save(folder, {"title": name, "edits": recipe, "points": [], "built": 0})
        tracks = self.request("/api/lobby")[1]["tracks"]
        self.assertEqual([track["name"] for track in tracks], ["original"])

    def test_a_lobby_offers_at_most_eight_places(self):
        folder = self.ac / "content" / "tracks" / "m2l_pass"
        (folder / "ui").mkdir(parents=True)
        (folder / "ui" / "ui_track.json").write_text(json.dumps({"pitboxes": "20"}))
        entry = {"name": "m2l_pass", "kind": "route", "title": "Pass", "built": 0}
        self.answers[""] = []
        with mock.patch.object(server.mytracks, "listing", return_value=[entry]):
            self.assertEqual(self.request("/api/lobby")[1]["tracks"][0]["places"], 8)

    def test_official_lobby_requires_the_published_version_without_a_build(self):
        self.answers[ID] = view(source="official", track_version=2, info=None)
        with self.track("a" * 64), mock.patch.object(lobby, "request", return_value=self.answers[ID]), \
                mock.patch.object(lobbyfresh, "current_data", side_effect=AssertionError):
            mark = self.ac / "content/tracks/m2l_pass" / server.mytracks.FILE
            mark.write_text(json.dumps({"official": {"id": "pass", "version": 1}}))
            self.request(f"/api/lobby/{ID}/join", {})
            self.assertEqual(self.posted[-1][1], {"state": "failed", "reason": "content"})
            mark.write_text(json.dumps({"official": {"id": "pass", "version": 2}}))
            self.assertEqual(self.request(f"/api/lobby/{ID}/build", {})[1]["state"], "ready")
        self.build.assert_not_called()

    def test_kunos_layout_lists_and_becomes_ready_only_when_installed(self):
        track, layout = "ks_brands_hatch", "indy"
        folder = self.ac / "content/tracks" / track
        ui = folder / "ui" / layout
        ui.mkdir(parents=True)
        (ui / "ui_track.json").write_text(json.dumps({"name": "Brands Hatch - Indy", "tags": ["original", "circuit"],
                                                      "pitboxes": 22}))
        (folder / f"{track}.kn5").touch()
        (folder / "models_indy.ini").write_text(f"[MODEL_0]\nFILE={track}.kn5\n")
        for root in (self.ac, self.ac / "server"):
            data = root / "content/tracks" / track / layout / "data"
            data.mkdir(parents=True)
            (data / "surfaces.ini").touch()
        tracks = self.request("/api/lobby")[1]["tracks"]
        self.assertEqual([(t["name"], t["layout"], t["title"], t["places"]) for t in tracks
                          if t.get("source") == "kunos"], [(track, layout, "Brands Hatch - Indy", 8)])
        self.answers[ID] = view(source="kunos", track=track, layout="gp", info=None)
        with mock.patch.object(lobby, "request", return_value=self.answers[ID]):
            self.request(f"/api/lobby/{ID}/join", {})
        self.assertEqual(self.posted[-1][1], {"state": "failed", "reason": "content"})
        self.answers[ID]["layout"] = layout
        self.assertEqual(self.request(f"/api/lobby/{ID}/build", {})[1]["state"], "ready")
        (folder / "models_indy.ini").write_text("[MODEL_0]\nFILE=missing_indy_geometry.kn5\n")
        self.assertEqual(self.request(f"/api/lobby/{ID}/build", {})[1]["state"], "failed")
        self.build.assert_not_called()

    def test_hosting_more_than_eight_places_is_refused(self):
        with mock.patch.object(multiplayer, "has_car", return_value=True):
            status, answer = self.request("/api/lobby/host", {"track": "m2l_pass", "car": "abarth", "slots": 9})
        self.assertEqual((status, answer["error"]), (400, "Places must be 2 to 8."))

    def test_another_track_under_the_hosts_name_is_not_replaced(self):
        with self.track("b" * 64):
            code, body = self.request(f"/api/lobby/{ID}/build", {})
        self.assertEqual(code, 409)
        self.assertIn("another track named m2l_pass", body["error"])
        self.build.assert_not_called()
        self.assertTrue((self.ac / "content" / "tracks" / "m2l_pass" / "m2l_pass.kn5").exists())

    def test_a_same_checksum_folder_is_ready_without_a_build(self):
        with self.track("a" * 64):
            code, body = self.request(f"/api/lobby/{ID}/build", {})
        self.assertEqual((code, body["state"]), (200, "ready"))
        self.build.assert_not_called()
        self.assertEqual(self.posted, [(f"{ID}/state", {"state": "ready"})])

    def test_join_reports_ready_only_for_an_installed_matching_track(self):
        for checksum, state in [("b" * 64, None), ("a" * 64, "ready")]:
            with self.subTest(checksum=checksum), self.track(checksum), mock.patch.object(lobby, "request", return_value=view()):
                self.assertEqual(self.request(f"/api/lobby/{ID}/join", {})[0], 200)
                self.assertEqual(self.request(f"/api/lobby/{ID}")[1]["member"]["state"], state)
        self.build.assert_not_called()
        self.assertEqual(self.posted, [(f"{ID}/state", {"state": "ready"})])

    def test_reopening_an_existing_membership_checks_the_installed_track_once(self):
        self.answers["own"] = {k: v for k, v in view().items() if k != "info"}
        with self.track("a" * 64) as digest:
            for _ in range(2):
                self.assertEqual(self.request(f"/api/lobby/{ID}")[1]["member"]["state"], "ready")
        digest.assert_called_once()
        self.get.assert_called_once_with(f"lobbies/{ID}")
        self.build.assert_not_called()

    def test_a_missing_track_is_built_from_the_code_under_the_hosts_name(self):
        code, body = self.request(f"/api/lobby/{ID}/build", {})
        self.assertEqual((code, body["state"]), (200, "building"))
        args = self.build.call_args
        self.assertEqual((args.args[0], args.args[1], args.args[2]), ("m2l_pass", "Pass", [[47.0, 12.8], [47.01, 12.81]]))
        self.assertEqual(args.kwargs["kind"], "route")
        self.assertEqual(self.posted, [(f"{ID}/state", {"state": "building", "progress": 0})])

    def test_another_version_fails_with_version(self):
        self.answers[ID] = view(version="0.8.0")
        code, body = self.request(f"/api/lobby/{ID}/build", {})
        self.assertEqual(code, 409)
        self.assertIn("Map2Lap version", body["error"])
        self.assertEqual(self.posted, [(f"{ID}/state", {"state": "failed", "reason": "version"})])
        self.build.assert_not_called()

    def test_a_started_build_is_still_tracked_if_its_first_state_report_times_out(self):
        with mock.patch.object(lobby, "report", side_effect=multiplayer.Refused("timeout", 503)):
            self.assertEqual(self.request(f"/api/lobby/{ID}/build", {})[0], 503)
        self.build.assert_called_once()
        self.assertEqual(server.lobby_member["state"], "building")
        server.job.update(state="done")
        with self.track("a" * 64):
            self.assertEqual(self.request(f"/api/lobby/{ID}/check", {})[1]["state"], "ready")

    def test_check_after_a_differing_build_fails_with_build(self):
        self.request(f"/api/lobby/{ID}/build", {})
        server.job.update(state="done")
        self.posted.clear()
        with self.track("c" * 64):
            code, body = self.request(f"/api/lobby/{ID}/check", {})
        self.assertEqual((code, body["state"]), (200, "failed"))
        self.assertEqual(self.posted, [(f"{ID}/state", {"state": "failed", "reason": "build"})])
        with self.track("a" * 64):
            server.lobby_member.update(state="building")
            self.posted.clear()
            self.assertEqual(self.request(f"/api/lobby/{ID}/check", {})[1]["state"], "ready")
        self.assertEqual(self.posted, [(f"{ID}/state", {"state": "ready"})])

    def test_a_finished_build_is_checked_when_the_page_polls(self):
        self.request(f"/api/lobby/{ID}/build", {})
        server.job.update(state="running")
        self.assertEqual(self.request(f"/api/lobby/{ID}")[1]["member"]["state"], "building")
        server.job.update(state="done")
        self.posted.clear()
        finished = threading.Event()
        with self.track("a" * 64), mock.patch.object(lobby, "report",
                side_effect=lambda i, fields: (self.posted.append((f"{i}/state", fields)), finished.set())):
            self.request(f"/api/lobby/{ID}")
            self.assertTrue(finished.wait(2))
        self.assertIn((f"{ID}/state", {"state": "ready"}), self.posted)

    def test_other_lobby_comes_from_the_list_and_missing_fresh_lobby_is_404(self):
        self.answers["own"] = None
        self.frame["lobbies"] = [view(members=[{"name": "Bob"}], you=None, starts=2)]
        code, body = self.request(f"/api/lobby/{ID}")
        self.assertEqual((code, body["members"], body["starts"], body["you"]), (200, [{"name": "Bob"}], 2, None))
        self.assertEqual(self.request("/api/lobby")[1]["lobbies"][0]["members"], 1)
        self.frame["lobbies"] = []
        self.assertEqual(self.request(f"/api/lobby/{ID}")[0], 404)
        self.frame.update(state="connecting", silent_s=12, ready=set())
        self.assertEqual(self.request(f"/api/lobby/{ID}")[0], 503)
        self.assertIn("unavailable", self.request("/api/lobby")[1]["error"])
        self.get.assert_not_called()

    def test_fresh_drive_uses_its_private_ticket_and_a_stale_drive_gets_one(self):
        self.answers[ID] = view(ticket=TICKET)
        with mock.patch.object(server, "_remote_ready"), mock.patch.object(server, "_launch_remote") as launch, \
                mock.patch.object(multiplayer, "installed", return_value=True), mock.patch.object(multiplayer, "has_car", return_value=True):
            self.assertEqual(self.request(f"/api/lobby/{ID}/drive", {})[0], 200)
            launch.assert_called_once_with(self.ac, TICKET)
            self.get.assert_not_called()
            self.frame.update(state="connecting", ready=set())
            self.assertEqual(self.request(f"/api/lobby/{ID}/drive", {})[0], 200)
            self.get.assert_called_once_with(f"lobbies/{ID}")

    def test_a_host_can_view_and_drive_its_other_lobby(self):
        self.answers["own"] = view(id="11111111-0000-4000-8000-111111111111", you="host")
        self.frame.update(member_lobby=view(ticket=TICKET, starts=2))
        self.frame["ready"].add("member_lobby")
        self.assertTrue(self.request(f"/api/lobby/{ID}")[1]["can_drive"])
        with mock.patch.object(server, "_remote_ready"), mock.patch.object(server, "_launch_remote") as launch, \
                mock.patch.object(multiplayer, "installed", return_value=True), mock.patch.object(multiplayer, "has_car", return_value=True):
            self.assertEqual(self.request(f"/api/lobby/{ID}/drive", {})[0], 200)
            launch.assert_called_once_with(self.ac, TICKET)
        self.get.assert_not_called()

    def test_global_card_reports_own_build_failure_without_lobby_secrets(self):
        member = dict(name="Bob", host=False, state="building", reason=None, progress=0.4)
        self.answers["own"] = view(ticket=TICKET, starts=2, slots=8, members=[{**member, "sender": "private-key"}])
        server.lobby_member.update(id=ID, state="building")
        server._member_state(ID, "failed", reason="build")
        _, status = self.request("/api/multiplayer")
        card, = status["lobbies"]
        self.assertEqual(card["build_error"], "Your build differs from the host's track.")
        self.assertEqual((card["slots"], card["members"]), (8, [member]))
        self.assertNotIn("ticket", card)
        self.assertNotIn("info", card)

    def test_old_secondary_ticket_is_hidden_once_the_primary_snapshot_is_current(self):
        self.answers["own"] = view(id="11111111-0000-4000-8000-111111111111", you="host")
        self.frame.update(member_lobby=view(ticket=TICKET, starts=2), lobbies=[view(you=None)])
        code, shown = self.request(f"/api/lobby/{ID}")
        self.assertEqual((code, shown["you"], shown["can_drive"]), (200, None, False))

    def test_membership_keeps_the_feed_without_a_page_until_the_site_removes_it(self):
        server.lobby_member["id"] = ID
        self.assertTrue(server._feed_busy())
        self.frame.update(state="connecting", ready=set())
        self.answers["own"] = None
        self.assertTrue(server._feed_busy())
        self.frame.update(state="open", ready={"lobby", "lobbies"})
        with mock.patch.object(multiplayer, "pending", return_value=False):
            self.assertFalse(server._feed_busy())

    def test_join_keeps_membership_and_hides_the_returned_secret(self):
        with mock.patch.object(lobby, "request", return_value=view(ticket=TICKET)):
            code, body = self.request(f"/api/lobby/{ID}/join", {})
        self.assertEqual(code, 200)
        self.assertNotIn("acs-secret-1", json.dumps(body))
        self.assertEqual(server.lobby_member["id"], ID)

    def test_progress_reports_do_not_wait_for_the_site_or_overlap(self):
        self.request(f"/api/lobby/{ID}/build", {})
        server.job.update(state="running", progress={"step": 1, "steps": 2, "done": 4, "total": 10})
        started, release = threading.Event(), threading.Event()

        def report(lobby_id, fields):
            started.set()
            release.wait(2)

        with mock.patch.object(lobby, "report", side_effect=report) as send:
            try:
                self.assertEqual(self.request(f"/api/lobby/{ID}")[0], 200)
                self.assertTrue(started.wait(1))
                self.assertEqual(self.request(f"/api/lobby/{ID}")[0], 200)
                send.assert_called_once_with(ID, {"state": "building", "progress": 0.2})
            finally:
                release.set()

    def test_the_page_never_sees_the_ticket(self):
        self.answers[ID] = view(ticket=TICKET, starts=1)
        code, body = self.request(f"/api/lobby/{ID}")
        self.assertEqual(code, 200)
        self.assertNotIn("ticket", body)
        self.assertTrue(body["can_drive"])
        self.assertNotIn("acs-secret-1", json.dumps(body))
        self.assertNotIn("203.0.113.5", json.dumps(body))

    def test_drive_while_ac_runs_is_refused_with_the_blocker(self):
        self.answers[ID] = view(ticket=TICKET, starts=1)
        with self.track("a" * 64), mock.patch.object(server.system, "running", return_value=True), \
                mock.patch.object(server.system, "start_ac") as start:
            code, body = self.request(f"/api/lobby/{ID}/drive", {})
        self.assertEqual((code, body["error"]), (409, "Assetto Corsa is already running"))
        start.assert_not_called()

    def test_routes_refuse_foreign_hosts_and_pages(self):
        self.assertEqual(self.request("/api/lobby", host="evil.example")[0], 403)
        self.assertEqual(self.request(f"/api/lobby/{ID}/build", {}, content_type="text/plain")[0], 403)
        self.assertEqual(self.request(f"/api/lobby/{ID}/build", {}, host="evil.example")[0], 403)
        self.build.assert_not_called()

    def test_shutdown_closes_hosting(self):
        with mock.patch.object(server.hosting, "close") as close:
            server.shutdown()
        close.assert_called_once_with()


if __name__ == "__main__":
    unittest.main()
