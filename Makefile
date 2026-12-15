.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara661 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara661 demo

grafico:
	./bin/ara661 grafico > assets/grafico.svg

serve:
	./bin/ara661 serve

assets:
	python3 tools/make_assets.py

check: test
	./bin/ara661 grafico > /tmp/ara661-grafico-check.svg
	diff assets/grafico.svg /tmp/ara661-grafico-check.svg
	./bin/ara661 demo > /dev/null
	./bin/ara661 detectar exemplo/itens.json > /dev/null

clean:
	rm -rf node_modules dist
