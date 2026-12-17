package chart_test

import (
	"bytes"
	"io"
	"os"
	"os/exec"
	"slices"
	"strings"
	"testing"

	"go.yaml.in/yaml/v4"
)

const releaseNamespace = "competition"

func render(t *testing.T, overrides ...string) []map[string]any {
	t.Helper()
	helm := os.Getenv("HELM_BIN")
	if helm == "" {
		var err error
		helm, err = exec.LookPath("helm")
		if err != nil {
			t.Skip("helm is required; set HELM_BIN or add helm to PATH")
		}
	}
	args := []string{"template", "ctf", ".", "--namespace", releaseNamespace}
	for _, override := range overrides {
		flag := "--set"
		if strings.HasSuffix(override, "=[]") {
			flag = "--set-json"
		}
		args = append(args, flag, override)
	}
	output, err := exec.Command(helm, args...).CombinedOutput()
	if err != nil {
		if strings.Contains(string(output), "missing in charts/ directory") {
			t.Skip("chart dependencies are not vendored; run `helm dependency build chart/`")
		}
		t.Fatalf("helm template: %v\n%s", err, output)
	}
	decoder := yaml.NewDecoder(bytes.NewReader(output))
	var documents []map[string]any
	for {
		var document map[string]any
		if err := decoder.Decode(&document); err == io.EOF {
			return documents
		} else if err != nil {
			t.Fatal(err)
		}
		if document != nil {
			documents = append(documents, document)
		}
	}
}

// documentByKind returns the document of the given kind and name.
func documentByKind(t *testing.T, documents []map[string]any, kind, name string) map[string]any {
	t.Helper()
	for _, document := range documents {
		if document["kind"] != kind {
			continue
		}
		if document["metadata"].(map[string]any)["name"] == name {
			return document
		}
	}
	t.Fatalf("no %s named %s was rendered", kind, name)
	return nil
}

func appConfig(t *testing.T, documents []map[string]any) map[string]any {
	t.Helper()
	for _, document := range documents {
		if document["kind"] != "Secret" {
			continue
		}
		data, _ := document["stringData"].(map[string]any)
		if raw, ok := data["config.yaml"].(string); ok {
			var config map[string]any
			if err := yaml.Unmarshal([]byte(raw), &config); err != nil {
				t.Fatal(err)
			}
			return config
		}
	}
	t.Fatal("missing application configuration")
	return nil
}

// valkeyDocuments returns everything the bundled upstream valkey chart rendered.
func valkeyDocuments(documents []map[string]any) []map[string]any {
	var found []map[string]any
	for _, document := range documents {
		if ownedByValkey(document) {
			found = append(found, document)
		}
	}
	return found
}

// ownedByValkey reports whether a document came from the upstream valkey chart
// rather than from this chart's own templates.
func ownedByValkey(document map[string]any) bool {
	metadata, ok := document["metadata"].(map[string]any)
	if !ok {
		return false
	}
	labels, _ := metadata["labels"].(map[string]any)
	return labels["app.kubernetes.io/name"] == "valkey"
}

// valkeyService returns the Service the bundled Valkey is reached through.
func valkeyService(t *testing.T, documents []map[string]any) (string, int) {
	t.Helper()
	for _, document := range valkeyDocuments(documents) {
		if document["kind"] != "Service" {
			continue
		}
		metadata := document["metadata"].(map[string]any)
		if metadata["labels"].(map[string]any)["app.kubernetes.io/component"] != "primary" {
			continue
		}
		ports := document["spec"].(map[string]any)["ports"].([]any)
		return metadata["name"].(string), ports[0].(map[string]any)["port"].(int)
	}
	t.Fatal("bundled Valkey rendered no primary Service")
	return "", 0
}

func TestExternalHostsAreNotNamespaceQualified(t *testing.T) {
	for _, host := range []string{"database.example.com", "192.0.2.10", "database.other.svc.cluster.local"} {
		t.Run(host, func(t *testing.T) {
			documents := render(t, "postgres.enabled=false", "valkey.enabled=false", "postgres.externalHost="+host, "valkey.externalHost="+host, "valkey.password=external-secret")
			config := appConfig(t, documents)
			postgres := config["database"].(map[string]any)["postgres"].(map[string]any)
			valkey := config["valkey"].(map[string]any)
			if postgres["host"] != host || valkey["host"] != host {
				t.Fatalf("external host changed: postgres=%v valkey=%v", postgres["host"], valkey["host"])
			}
			if bundled := valkeyDocuments(documents); len(bundled) != 0 {
				t.Fatalf("external mode rendered the bundled Valkey: %d resources", len(bundled))
			}
			for _, document := range documents {
				if document["kind"] == "StatefulSet" {
					t.Fatal("external mode rendered a bundled database")
				}
			}
		})
	}
}

// TestBundledValkeyAddressMatchesRenderedService pins cbctf.valkey.fullname, the
// only place this chart reimplements the upstream valkey chart's naming rule.
// The application configuration has to reach the Service the subchart renders,
// and nothing else in this chart could notice the two drifting apart.
func TestBundledValkeyAddressMatchesRenderedService(t *testing.T) {
	documents := render(t, "valkey.auth.aclUsers.default.password=bundled-secret")
	config := appConfig(t, documents)
	connection := config["valkey"].(map[string]any)
	if connection["pwd"] != "bundled-secret" {
		t.Fatalf("platform password does not follow the bundled Valkey ACL entry: %v", connection["pwd"])
	}
	name, port := valkeyService(t, documents)
	if connection["host"] != name+"."+releaseNamespace {
		t.Fatalf("platform addresses %v but the bundled Valkey Service is %s", connection["host"], name)
	}
	if connection["port"] != port {
		t.Fatalf("platform dials port %v but the bundled Valkey Service exposes %d", connection["port"], port)
	}
}

// postgresService returns the Service the bundled PostgreSQL is reached through.
func postgresService(t *testing.T, documents []map[string]any) (string, int) {
	t.Helper()
	for _, document := range documents {
		if document["kind"] != "Service" {
			continue
		}
		metadata := document["metadata"].(map[string]any)
		labels, _ := metadata["labels"].(map[string]any)
		if labels["app.kubernetes.io/name"] != "postgres" || labels["app.kubernetes.io/component"] != "primary" {
			continue
		}
		spec := document["spec"].(map[string]any)
		if spec["clusterIP"] == "None" {
			continue
		}
		ports := spec["ports"].([]any)
		return metadata["name"].(string), ports[0].(map[string]any)["port"].(int)
	}
	t.Fatal("bundled PostgreSQL rendered no primary Service")
	return "", 0
}

// TestBundledPostgresAddressMatchesRenderedService pins cbctf.postgres.fullname,
// the only place this chart reimplements the upstream postgresql chart's naming
// rule. The application configuration has to reach the Service the subchart
// renders, and nothing else in this chart could notice the two drifting apart.
func TestBundledPostgresAddressMatchesRenderedService(t *testing.T) {
	documents := render(t, "postgres.auth.password=bundled-secret")
	config := appConfig(t, documents)
	connection := config["database"].(map[string]any)["postgres"].(map[string]any)
	if connection["pwd"] != "bundled-secret" {
		t.Fatalf("platform password does not follow the bundled PostgreSQL auth: %v", connection["pwd"])
	}
	name, port := postgresService(t, documents)
	if connection["host"] != name+"."+releaseNamespace {
		t.Fatalf("platform addresses %v but the bundled PostgreSQL Service is %s", connection["host"], name)
	}
	if connection["port"] != port {
		t.Fatalf("platform dials port %v but the bundled PostgreSQL Service exposes %d", connection["port"], port)
	}
}

func TestValkeyEphemeralVolumeAndPullSecrets(t *testing.T) {
	documents := render(t, "valkey.persistence.enabled=false", "valkey.persistence.size=", "valkey.imagePullSecrets[0]=registry-key")
	for _, document := range documents {
		if document["kind"] == "PersistentVolumeClaim" && ownedByValkey(document) {
			t.Fatal("ephemeral Valkey rendered a PVC")
		}
	}
	var pod map[string]any
	for _, document := range valkeyDocuments(documents) {
		if document["kind"] == "Deployment" {
			pod = document["spec"].(map[string]any)["template"].(map[string]any)["spec"].(map[string]any)
		}
	}
	if pod == nil {
		t.Fatal("bundled Valkey rendered no Deployment")
	}
	if secret := pod["imagePullSecrets"].([]any)[0].(map[string]any)["name"]; secret != "registry-key" {
		t.Fatal("Valkey image pull secret is missing")
	}
	found := false
	for _, raw := range pod["volumes"].([]any) {
		volume := raw.(map[string]any)
		if volume["name"] == "valkey-data" {
			_, found = volume["emptyDir"]
		}
	}
	if !found {
		t.Fatal("Valkey data mount has no emptyDir volume")
	}
}

func TestValkeyPersistenceIsRetainedOnUninstall(t *testing.T) {
	documents := render(t)
	var volume bool
	for _, document := range documents {
		metadata := document["metadata"].(map[string]any)
		labels, _ := metadata["labels"].(map[string]any)
		if document["kind"] != "PersistentVolumeClaim" || labels["app.kubernetes.io/name"] != "valkey" {
			continue
		}
		annotations, _ := metadata["annotations"].(map[string]any)
		if annotations["helm.sh/resource-policy"] != "keep" {
			t.Fatal("Valkey volume is deleted on helm uninstall")
		}
		volume = true
	}
	if !volume {
		t.Fatal("bundled Valkey rendered no volume")
	}
}

// Runtime workloads inherit the pull secrets of the default ServiceAccount, so
// the platform itself must not read the secrets.
func TestPlatformDoesNotReadPullSecrets(t *testing.T) {
	documents := render(t)
	for _, document := range documents {
		if document["kind"] != "Role" {
			continue
		}
		for _, raw := range document["rules"].([]any) {
			rule := raw.(map[string]any)
			if slices.Contains(rule["resources"].([]any), "secrets") {
				t.Fatalf("the platform still has a secret rule: %v", rule)
			}
		}
	}
}

func TestRuntimeAndApplicationShareTheNamespaceClaim(t *testing.T) {
	documents := render(t)
	// The only PVCs rendered as standalone objects are the shared data volume
	// and the one the valkey subchart asks for; PostgreSQL uses a claim template.
	for _, document := range documents {
		if document["kind"] == "PersistentVolumeClaim" && !ownedByValkey(document) {
			name := document["metadata"].(map[string]any)["name"]
			if name != "competition-shared-volume" {
				t.Fatalf("unexpected PVC: %v", name)
			}
		}
		if document["kind"] != "Deployment" || ownedByValkey(document) {
			continue
		}
		spec := document["spec"].(map[string]any)["template"].(map[string]any)["spec"].(map[string]any)
		for _, raw := range spec["volumes"].([]any) {
			volume := raw.(map[string]any)
			if volume["name"] == "data" && volume["persistentVolumeClaim"].(map[string]any)["claimName"] != "competition-shared-volume" {
				t.Fatal("application PVC does not match the namespace claim")
			}
		}
	}
}

func TestApplicationStoresDataAndLogsInFixedDirectories(t *testing.T) {
	documents := render(t)
	if _, ok := appConfig(t, documents)["data_dir"]; ok {
		t.Fatal("the application configuration carries data_dir")
	}
	spec := appDeployment(t, documents)["spec"].(map[string]any)["template"].(map[string]any)["spec"].(map[string]any)
	mounts := map[string]string{}
	for _, raw := range spec["containers"].([]any)[0].(map[string]any)["volumeMounts"].([]any) {
		mount := raw.(map[string]any)
		mounts[mount["name"].(string)] = mount["mountPath"].(string)
	}
	if mounts["data"] != "/app/data" || mounts["logs"] != "/app/logs" {
		t.Fatalf("application mounts: %v", mounts)
	}
	found := false
	for _, raw := range spec["volumes"].([]any) {
		volume := raw.(map[string]any)
		if volume["name"] == "logs" {
			_, found = volume["emptyDir"]
		}
	}
	if !found {
		t.Fatal("logs are not mounted on a volume separate from the shared data volume")
	}
}

func TestVictimTimeoutsReachTheConfig(t *testing.T) {
	documents := render(t,
		"cbctf.k8s.victim.timeout.pod=300",
		"cbctf.k8s.victim.timeout.vpc=900",
	)
	config := appConfig(t, documents)
	timeout := config["k8s"].(map[string]any)["victim"].(map[string]any)["timeout"].(map[string]any)
	if timeout["pod"] != 300 || timeout["vpc"] != 900 {
		t.Fatalf("victim timeouts: %v", timeout)
	}
}

// Every key under `cbctf` in values.yaml has to reach the rendered
// configuration under the same path, or the value silently does nothing for the
// operator who sets it.
func TestGeoCityDBURLReachesTheConfig(t *testing.T) {
	const source = "https://mirror.example.com/GeoLite2-City.mmdb"
	config := appConfig(t, render(t, "cbctf.geocity_db.url="+source))
	geocity := config["geocity_db"].(map[string]any)
	if geocity["url"] != source {
		t.Fatalf("geocity_db.url = %v, want %s", geocity["url"], source)
	}
}

func TestEveryPlatformValueReachesTheConfig(t *testing.T) {
	raw, err := os.ReadFile("values.yaml")
	if err != nil {
		t.Fatal(err)
	}
	var values struct {
		CBCTF map[string]any `yaml:"cbctf"`
	}
	if err := yaml.Unmarshal(raw, &values); err != nil {
		t.Fatal(err)
	}
	config := appConfig(t, render(t))
	var walk func(node map[string]any, path []string)
	walk = func(node map[string]any, path []string) {
		for key, value := range node {
			current := append(slices.Clone(path), key)
			child, ok := value.(map[string]any)
			if !ok {
				if !hasConfigPath(config, current) {
					t.Errorf("cbctf.%s reaches no configuration key", strings.Join(current, "."))
				}
				continue
			}
			walk(child, current)
		}
	}
	walk(values.CBCTF, nil)
}

func hasConfigPath(config map[string]any, path []string) bool {
	for _, key := range path[:len(path)-1] {
		child, ok := config[key].(map[string]any)
		if !ok {
			return false
		}
		config = child
	}
	_, ok := config[path[len(path)-1]]
	return ok
}

// The rendered configuration carries the database and the cache passwords, so
// the chart keeps it in a Secret, and the application mounts that Secret.
func TestApplicationConfigurationIsASecret(t *testing.T) {
	const password = "bundled-secret"
	documents := render(t, "postgres.auth.password="+password, "valkey.auth.aclUsers.default.password="+password)
	secret := documentByKind(t, documents, "Secret", "ctf-cbctf")
	if secret["type"] != "Opaque" {
		t.Fatalf("the configuration Secret has type %v", secret["type"])
	}
	raw := secret["stringData"].(map[string]any)["config.yaml"].(string)
	if !strings.Contains(raw, password) {
		t.Fatal("the configuration Secret lost the dependency password")
	}
	for _, document := range documents {
		if document["kind"] != "ConfigMap" {
			continue
		}
		metadata := document["metadata"].(map[string]any)
		if !strings.HasPrefix(metadata["name"].(string), "ctf-cbctf") {
			continue
		}
		for key, value := range document["data"].(map[string]any) {
			if text, _ := value.(string); strings.Contains(text, password) {
				t.Fatalf("ConfigMap %v key %s holds a password", metadata["name"], key)
			}
		}
	}
	pod := appDeployment(t, documents)["spec"].(map[string]any)["template"].(map[string]any)["spec"].(map[string]any)
	for _, entry := range pod["volumes"].([]any) {
		volume := entry.(map[string]any)
		if volume["name"] != "config" {
			continue
		}
		source, ok := volume["secret"].(map[string]any)
		if !ok || source["secretName"] != "ctf-cbctf" {
			t.Fatalf("the application mounts the configuration from %v", volume)
		}
		return
	}
	t.Fatal("the application does not mount the configuration Secret")
}

func TestEmptyPolicyListsRemainLists(t *testing.T) {
	config := appConfig(t, render(t, "cbctf.gin.allowed_origins=[]", "cbctf.gin.trusted_proxies=[]"))
	gin := config["gin"].(map[string]any)
	for _, key := range []string{"allowed_origins", "trusted_proxies"} {
		list, ok := gin[key].([]any)
		if !ok || len(list) != 0 {
			t.Fatalf("%s must be an explicit empty list, got %#v", key, gin[key])
		}
	}
}

func TestOperatorPullSecretReachesTheConfigTheRoleAndTheRuntimeWorkloads(t *testing.T) {
	documents := render(t, "cbctf.k8s.image_pull_secret=registry-key")
	for _, document := range documents {
		if document["kind"] != "Secret" {
			continue
		}
		name := document["metadata"].(map[string]any)["name"].(string)
		if !strings.HasPrefix(name, "ctf-cbctf") {
			continue
		}
		data, _ := document["stringData"].(map[string]any)
		if _, ok := data["config.yaml"]; !ok {
			t.Fatalf("the chart created a Secret: %v", document["metadata"])
		}
	}
	config := appConfig(t, documents)
	k8s := config["k8s"].(map[string]any)
	if k8s["image_pull_secret"] != "registry-key" {
		t.Fatalf("the pull secret is not configured: %v", k8s["image_pull_secret"])
	}
	role := documentByKind(t, documents, "Role", "ctf-cbctf")
	rules := role["rules"].([]any)
	found := false
	for _, rule := range rules {
		rule := rule.(map[string]any)
		if rule["resources"].([]any)[0] != "secrets" {
			continue
		}
		names := rule["resourceNames"].([]any)
		found = len(names) == 1 && names[0] == "registry-key"
	}
	if !found {
		t.Fatalf("the Role does not grant access to the pull secret: %v", rules)
	}
	serviceAccount := documentByKind(t, documents, "ServiceAccount", "competition-runtime")
	if serviceAccount["automountServiceAccountToken"] != false {
		t.Fatal("runtime ServiceAccount mounts a token")
	}
	secrets, ok := serviceAccount["imagePullSecrets"].([]any)
	if !ok || len(secrets) != 1 || secrets[0].(map[string]any)["name"] != "registry-key" {
		t.Fatalf("runtime ServiceAccount pull secrets: %v", serviceAccount["imagePullSecrets"])
	}
}

func TestRuntimeServiceAccountWithoutCredentials(t *testing.T) {
	documents := render(t)
	serviceAccount := documentByKind(t, documents, "ServiceAccount", "competition-runtime")
	if _, ok := serviceAccount["imagePullSecrets"]; ok {
		t.Fatal("runtime ServiceAccount has pull secrets without configured credentials")
	}
	config := appConfig(t, documents)
	k8s := config["k8s"].(map[string]any)
	if k8s["image_pull_secret"] != "" {
		t.Fatalf("the pull secret is configured: %v", k8s["image_pull_secret"])
	}
	role := documentByKind(t, documents, "Role", "ctf-cbctf")
	for _, rule := range role["rules"].([]any) {
		rule := rule.(map[string]any)
		if rule["resources"].([]any)[0] == "secrets" {
			t.Fatalf("the Role grants access to secrets without a pull secret: %v", rule)
		}
	}
}

func TestPostgresEphemeralVolumeAndPullSecrets(t *testing.T) {
	documents := render(t, "postgres.primary.persistence.enabled=false", "postgres.global.imagePullSecrets[0].name=registry-key")
	for _, document := range documents {
		if document["kind"] != "StatefulSet" {
			continue
		}
		spec := document["spec"].(map[string]any)
		if _, ok := spec["volumeClaimTemplates"]; ok {
			t.Fatal("ephemeral database rendered a PVC template")
		}
		pod := spec["template"].(map[string]any)["spec"].(map[string]any)
		secrets := pod["imagePullSecrets"].([]any)
		if secrets[0].(map[string]any)["name"] != "registry-key" {
			t.Fatal("database image pull secret is missing")
		}
		found := false
		for _, raw := range pod["volumes"].([]any) {
			volume := raw.(map[string]any)
			if volume["name"] == "data" {
				_, found = volume["emptyDir"]
			}
		}
		if !found {
			t.Fatal("database data mount has no emptyDir volume")
		}
	}
}

// appDeployment returns the chart's own Deployment, not the one the upstream
// valkey chart renders.
func appDeployment(t *testing.T, documents []map[string]any) map[string]any {
	t.Helper()
	for _, document := range documents {
		if document["kind"] != "Deployment" || ownedByValkey(document) {
			continue
		}
		return document
	}
	t.Fatal("the chart rendered no Deployment")
	return nil
}

// The platform connects to PostgreSQL and Valkey while starting and exits when
// either is unreachable, so the Pod must wait for both before the first
// container start.
func TestApplicationWaitsForDependencies(t *testing.T) {
	documents := render(t)
	config := appConfig(t, documents)
	postgres := config["database"].(map[string]any)["postgres"].(map[string]any)
	pod := appDeployment(t, documents)["spec"].(map[string]any)["template"].(map[string]any)["spec"].(map[string]any)
	initContainers, ok := pod["initContainers"].([]any)
	if !ok || len(initContainers) == 0 {
		t.Fatal("the application Deployment has no init container")
	}
	command := initContainers[0].(map[string]any)["command"].([]any)
	script := command[len(command)-1].(string)
	for _, endpoint := range []string{postgres["host"].(string), config["valkey"].(map[string]any)["host"].(string)} {
		if !strings.Contains(script, endpoint) {
			t.Fatalf("the dependency wait does not cover %s: %s", endpoint, script)
		}
	}
}

// A release pins the application image to its own version, so the rendered
// image must carry the chart appVersion instead of the moving latest tag.
func TestApplicationImageUsesTheChartAppVersion(t *testing.T) {
	raw, err := os.ReadFile("Chart.yaml")
	if err != nil {
		t.Fatal(err)
	}
	var chart struct {
		AppVersion string `yaml:"appVersion"`
	}
	if err := yaml.Unmarshal(raw, &chart); err != nil {
		t.Fatal(err)
	}
	if chart.AppVersion == "" || chart.AppVersion == "latest" {
		t.Fatalf("the chart appVersion does not pin a release: %q", chart.AppVersion)
	}
	documents := render(t)
	containers := appDeployment(t, documents)["spec"].(map[string]any)["template"].(map[string]any)["spec"].(map[string]any)["containers"].([]any)
	image := containers[0].(map[string]any)["image"].(string)
	if !strings.HasSuffix(image, ":"+chart.AppVersion) {
		t.Fatalf("the application image %q does not use the chart appVersion %q", image, chart.AppVersion)
	}
}

// The platform asks the image registries which digest a tag points to, so the
// proxy of the operator has to reach the Pod of the platform.
func TestProxyReachesTheApplicationPod(t *testing.T) {
	documents := render(t, "proxy.httpProxy=http://proxy.cluster.local:3128")
	pod := appDeployment(t, documents)["spec"].(map[string]any)["template"].(map[string]any)["spec"].(map[string]any)
	containers := pod["containers"].([]any)
	env := map[string]string{}
	for _, entry := range containers[0].(map[string]any)["env"].([]any) {
		variable := entry.(map[string]any)
		env[variable["name"].(string)] = variable["value"].(string)
	}
	if env["HTTP_PROXY"] != "http://proxy.cluster.local:3128" {
		t.Fatalf("HTTP_PROXY = %q", env["HTTP_PROXY"])
	}
	// The registry lookups are HTTPS, so an empty httpsProxy falls back to the
	// httpProxy instead of leaving the registries unreachable.
	if env["HTTPS_PROXY"] != "http://proxy.cluster.local:3128" {
		t.Fatalf("HTTPS_PROXY = %q", env["HTTPS_PROXY"])
	}
	if env["NO_PROXY"] == "" {
		t.Fatal("the proxy has no bypass list")
	}
}

// Without a proxy the platform reaches the registries on its own.
func TestWithoutProxyTheApplicationHasNoProxyVariables(t *testing.T) {
	documents := render(t)
	pod := appDeployment(t, documents)["spec"].(map[string]any)["template"].(map[string]any)["spec"].(map[string]any)
	containers := pod["containers"].([]any)
	env, _ := containers[0].(map[string]any)["env"].([]any)
	for _, entry := range env {
		name := entry.(map[string]any)["name"].(string)
		if name != "TZ" {
			t.Fatalf("the application carries the unexpected variable %s", name)
		}
	}
}
