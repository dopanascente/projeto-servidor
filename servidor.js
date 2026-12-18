const http = require("node:http");
const fs = require("node:fs");

function enviarArquivo(resposta, arquivo, tipo, status = 200) {
    const conteudo = fs.readFileSync(__dirname + "/" + arquivo);
    resposta.writeHead(status, { "Content-Type": tipo });
    resposta.end(conteudo);
}


function carregarFuncionarios() {
    const texto = fs.readFileSync(
        __dirname + "/dados/funcionarios.json", "utf-8"
    );
    return JSON.parse(texto);
}

function autenticar(matricula, senha) {
    const funcionarios = carregarFuncionarios();
    for (let i = 0; i < funcionarios.length; i++) {
        const funcionario = funcionarios[i];
        if (funcionario.matricula === matricula &&
            funcionario.senha === senha) {
            return funcionario;
        }
    }
    return null;
}

function escaparHTML(valor) {
    return String(valor)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function gerarPortal(funcionario) {
    let linhas = "";
    let somaMedias = 0;
    let totalAtrasos = 0;
    const projetos = funcionario.projetos;

    for (let i = 0; i < projetos.length; i++) {
        const d = projetos[i];
        const media = (d.nota1 + d.nota2) / 2;
        somaMedias += media;
        totalAtrasos += d.atrasos;
        let classe = "ok";
        if (media < 7) {
            classe = "alerta";
        }
        linhas += `
            <tr>
                <td>${escaparHTML(d.nome)}</td>
                <td>${d.nota1.toFixed(1)}</td>
                <td>${d.nota2.toFixed(1)}</td>
                <td class="${classe}">${media.toFixed(2)}</td>
                <td>${d.atrasos}</td>
            </tr>`;
    }
    let mediaGeral = "—";
    if (projetos.length > 0) {
        mediaGeral = (somaMedias / projetos.length).toFixed(2);
    }
    let html = fs.readFileSync(
        __dirname + "/paginas/portal.html", "utf-8"
    );
    html = html.replace("{{NOME}}", () => escaparHTML(funcionario.nome));
    html = html.replace("{{MATRICULA}}", () => escaparHTML(funcionario.matricula));
    html = html.replace("{{CARGO}}", () => escaparHTML(funcionario.cargo));
    html = html.replace("{{SETOR}}", () => escaparHTML(funcionario.setor));
    html = html.replace("{{MEDIA}}", mediaGeral);
    html = html.replace("{{TOTAL}}", projetos.length);
    html = html.replace("{{ATRASOS}}", totalAtrasos);
    html = html.replace("{{PROJETOS}}", () => linhas);
    return html;
}

function processarLogin(requisicao, resposta) {
    let dados = "";
    requisicao.setEncoding("utf8");
    requisicao.on("data", function (parte) {
        dados += parte;
    });
    requisicao.on("end", function () {
        try {
            const formulario = new URLSearchParams(dados);
            const matricula = formulario.get("matricula");
            const senha = formulario.get("senha");
            const funcionario = autenticar(matricula, senha);
            resposta.setHeader("Cache-Control", "no-store");
            if (funcionario === null) {
                console.log("Acesso negado");
                enviarArquivo(resposta, "paginas/erro.html",
                    "text/html; charset=utf-8", 401);
            } else {
                console.log("Acesso autorizado: " + funcionario.matricula);
                const html = gerarPortal(funcionario);
                resposta.writeHead(200, {
                    "Content-Type": "text/html; charset=utf-8"
                });
                resposta.end(html);
            }
        } catch (erro) {
            console.error(erro.message);
            resposta.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
            resposta.end("Erro interno do servidor");
        }
    });
}

const servidor = http.createServer(function (requisicao, resposta) {
    if (requisicao.method === "GET") {
        if (requisicao.url === "/" || requisicao.url === "/index.html") {
            enviarArquivo(resposta, "index.html", "text/html; charset=utf-8");
            return;
        } else if (requisicao.url === "/estilo.css") {
            enviarArquivo(resposta, "estilo.css", "text/css; charset=utf-8");
            return;
        } else if (requisicao.url === "/app.js") {
            enviarArquivo(resposta, "app.js", "text/javascript; charset=utf-8");
            return;
        }
    } else if (requisicao.method === "POST" && requisicao.url === "/login") {
        processarLogin(requisicao, resposta);
        return;
    }
    resposta.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    resposta.end("Página não encontrada");
});

servidor.listen(3000, "127.0.0.1");
console.log("Servidor iniciado em http://localhost:3000");
