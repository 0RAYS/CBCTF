package db

import (
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"strings"
	"testing"
)

func TestCascadingReposDoNotUseLeafDeleteByField(t *testing.T) {
	entries, err := os.ReadDir(".")
	if err != nil {
		t.Fatalf("read db dir: %v", err)
	}

	fset := token.NewFileSet()
	files := make(map[string]*ast.File)
	cascadingRepos := make(map[string]bool)

	for _, entry := range entries {
		name := entry.Name()
		if entry.IsDir() || !strings.HasSuffix(name, ".go") || strings.HasSuffix(name, "_test.go") {
			continue
		}
		file, err := parser.ParseFile(fset, name, nil, 0)
		if err != nil {
			t.Fatalf("parse %s: %v", name, err)
		}
		files[name] = file
		for _, decl := range file.Decls {
			fn, ok := decl.(*ast.FuncDecl)
			if !ok || fn.Recv == nil || len(fn.Recv.List) == 0 {
				continue
			}
			if fn.Name.Name != "Delete" && fn.Name.Name != "DeleteByID" {
				continue
			}
			recv := receiverTypeName(fn.Recv.List[0].Type)
			if recv != "" && recv != "BaseRepo" {
				cascadingRepos[recv] = true
			}
		}
	}

	for name, file := range files {
		for _, decl := range file.Decls {
			fn, ok := decl.(*ast.FuncDecl)
			if !ok || fn.Recv == nil || len(fn.Recv.List) == 0 || fn.Body == nil {
				continue
			}
			recv := receiverTypeName(fn.Recv.List[0].Type)
			if !cascadingRepos[recv] {
				continue
			}
			ast.Inspect(fn.Body, func(n ast.Node) bool {
				call, ok := n.(*ast.CallExpr)
				if !ok {
					return true
				}
				sel, ok := call.Fun.(*ast.SelectorExpr)
				if ok && sel.Sel.Name == "deleteByField" {
					t.Errorf("%s: %s.%s calls deleteByField directly on a repo with custom Delete/DeleteByID; use cascadeDeleteByField", name, recv, fn.Name.Name)
				}
				return true
			})
		}
	}
}

func receiverTypeName(expr ast.Expr) string {
	if star, ok := expr.(*ast.StarExpr); ok {
		expr = star.X
	}
	switch v := expr.(type) {
	case *ast.Ident:
		return v.Name
	case *ast.IndexExpr:
		if ident, ok := v.X.(*ast.Ident); ok {
			return ident.Name
		}
	}
	return ""
}
