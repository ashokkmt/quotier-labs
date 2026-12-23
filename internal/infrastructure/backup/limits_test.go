package backup

import "testing"

func TestBackupLimits(t *testing.T) {
	if err := checkLimits(4096, 2<<30); err != nil {
		t.Fatal(err)
	}
	if checkLimits(4097, 1) == nil || checkLimits(3, (2<<30)+1) == nil {
		t.Fatal("oversized backup accepted")
	}
	for _, name := range []string{"assets/../escape", "assets/foo/../../db", "assets//file", "assets/drive:stream", "assets/dir\\file", "../outside", "/absolute"} {
		if safeMember(name) {
			t.Errorf("unsafe archive path %q", name)
		}
	}
}
