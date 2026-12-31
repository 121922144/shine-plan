import importlib.util
import io
from pathlib import Path
import tarfile
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("deploy", Path(__file__).with_name("huawei-deploy.py"))
deploy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(deploy)

class ArchiveTests(unittest.TestCase):
    def run_archive(self, extras=(), commit="a"*40):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            dest = root / "out"
            dest.mkdir()
            archive = root / "package.tar.gz"
            with tarfile.open(archive, "w:gz") as tar:
                for name, content in [(".output/server/index.mjs", b"test"), ("schema.sql", b"schema"),
                                      ("release-commit.txt", commit.encode())]:
                    info = tarfile.TarInfo(name)
                    info.size = len(content)
                    tar.addfile(info, io.BytesIO(content))
                for info in extras:
                    tar.addfile(info)
            result = deploy.unpack(archive, dest)
            self.assertEqual((dest / ".output/server/index.mjs").read_bytes(), b"test")
            return result

    def test_valid(self):
        self.assertEqual(self.run_archive(), "a"*40)

    def test_traversal(self):
        with self.assertRaises(ValueError):
            self.run_archive([tarfile.TarInfo(".output/../../escape")])

    def test_absolute(self):
        with self.assertRaises(ValueError):
            self.run_archive([tarfile.TarInfo("/etc/escape")])

    def test_symlink(self):
        info = tarfile.TarInfo(".output/link")
        info.type = tarfile.SYMTYPE
        info.linkname = "/etc"
        with self.assertRaises(ValueError):
            self.run_archive([info])

    def test_invalid_commit(self):
        with self.assertRaises(ValueError):
            self.run_archive(commit="../../bad")

if __name__ == "__main__":
    unittest.main()
