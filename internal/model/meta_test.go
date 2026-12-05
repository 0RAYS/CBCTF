package model

import (
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"strings"
	"testing"
)

func TestAllBaseModelsRegisteredInMetadata(t *testing.T) {
	entries, err := os.ReadDir(".")
	if err != nil {
		t.Fatalf("read model dir: %v", err)
	}

	registered := make(map[string]bool, len(metadataRegistry))
	for modelType, meta := range metadataRegistry {
		if meta.Name == "" || meta.Table == "" || len(meta.UniqueFields) == 0 {
			t.Fatalf("incomplete metadata for %s: %+v", modelType.Name(), meta)
		}
		registered[modelType.Name()] = true
	}

	fset := token.NewFileSet()
	for _, entry := range entries {
		name := entry.Name()
		if entry.IsDir() || !strings.HasSuffix(name, ".go") || strings.HasSuffix(name, "_test.go") {
			continue
		}
		file, err := parser.ParseFile(fset, name, nil, 0)
		if err != nil {
			t.Fatalf("parse %s: %v", name, err)
		}
		for _, decl := range file.Decls {
			gen, ok := decl.(*ast.GenDecl)
			if !ok || gen.Tok != token.TYPE {
				continue
			}
			for _, spec := range gen.Specs {
				typeSpec, ok := spec.(*ast.TypeSpec)
				if !ok {
					continue
				}
				structType, ok := typeSpec.Type.(*ast.StructType)
				if !ok || !embedsBaseModel(structType) {
					continue
				}
				if !registered[typeSpec.Name.Name] {
					t.Errorf("model %s embeds BaseModel but is missing from metadataRegistry", typeSpec.Name.Name)
				}
			}
		}
	}

	if got := len(RegisteredModels()); got != len(metadataRegistry) {
		t.Fatalf("RegisteredModels count = %d, want %d", got, len(metadataRegistry))
	}
}

func embedsBaseModel(structType *ast.StructType) bool {
	for _, field := range structType.Fields.List {
		if len(field.Names) != 0 {
			continue
		}
		if ident, ok := field.Type.(*ast.Ident); ok && ident.Name == "BaseModel" {
			return true
		}
	}
	return false
}
