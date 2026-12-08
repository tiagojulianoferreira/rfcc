# Altere a importação antiga para buscar direto de 'app'
from app import create_app  
from app.extensions import db
from app.auth.models import Perfil, Usuario  
from app.agendamento.models import Especialidade, Agendamento  # Novas importações
from app.pacientes.models import Paciente  # Importação de pacientes
from werkzeug.security import generate_password_hash 
from datetime import date

# Cria a instância do aplicativo para o script ter acesso ao banco
app = create_app()

with app.app_context():
    # 0. Garante a criação física de todas as tabelas declaradas no código
    print("⚙️ Verificando e criando tabelas físicas no banco de dados...")
    db.create_all()
    print("✅ Tabelas estruturadas com sucesso!")

    # 1. Criação dos Perfis Padrão
    perfis_padrao = ["Coordenadora", "Enfermeira", "Atendente"]
    perfis_objetos = {}
    
    for nome in perfis_padrao:
        perfil_existente = Perfil.query.filter_by(nome=nome).first()
        if not perfil_existente:
            perfil_existente = Perfil(nome=nome)
            db.session.add(perfil_existente)
            print(f"Perfil '{nome}' preparado para inserção.")
        perfis_objetos[nome] = perfil_existente
            
    try:
        db.session.commit()
        print("✅ Perfis verificados/inseridos com sucesso!")
    except Exception as e:
        db.session.rollback()
        print(f"❌ Erro ao popular perfis: {e}")
        exit(1)

    # 2. Criação dos Usuários de Teste vinculados aos Perfis
    usuarios_teste = [
        {
            "nome": "Coordenadora Geral",
            "email": "coordenadora@liga.com",
            "senha": "rfcc2026",
            "perfil_nome": "Coordenadora"
        },
        {
            "nome": "Enfermeira Chefe",
            "email": "enfermeira@liga.com",
            "senha": "liga5000",
            "perfil_nome": "Enfermeira"
        },
        {
            "nome": "Atendente Recepção",
            "email": "atendente@liga.com",
            "senha": "atendimento123",
            "perfil_nome": "Atendente"
        }
    ]

    # Descobre dinamicamente qual palavra-chave seu modelo Usuario usa para armazenar a senha
    campos_usuario = dir(Usuario)
    campo_senha_real = "password_hash"
    
    if "senha_hash" in campos_usuario:
        campo_senha_real = "senha_hash"
    elif "password" in campos_usuario:
        campo_senha_real = "password"
    elif "senha" in campos_usuario:
        campo_senha_real = "senha"

    usuarios_criados = {}

    for dados in usuarios_teste:
        usuario_existente = Usuario.query.filter_by(email=dados["email"]).first()
        if not usuario_existente:
            
            # Monta os argumentos dinamicamente para evitar o erro de TypeError
            kwargs_usuario = {
                "nome": dados["nome"],
                "email": dados["email"],
                "perfil_id": perfis_objetos[dados["perfil_nome"]].id
            }
            
            # Verifica se seu modelo tem o atributo "ativo"
            if "ativo" in campos_usuario:
                kwargs_usuario["ativo"] = True
                
            # Adiciona a senha hash no campo correto descoberto
            kwargs_usuario[campo_senha_real] = generate_password_hash(dados["senha"])
            
            try:
                usuario_existente = Usuario(**kwargs_usuario)
                db.session.add(usuario_existente)
                print(f"Usuário de teste '{dados['email']}' preparado.")
            except TypeError as e:
                print(f"⚠️ Erro ao instanciar: {e}")
        
        usuarios_criados[dados["perfil_nome"]] = usuario_existente

    try:
        db.session.commit()
        print("✅ Usuários de teste verificados/inseridos com sucesso!")
    except Exception as e:
        db.session.rollback()
        print(f"❌ Erro ao salvar os usuários no banco: {e}")
        exit(1)

    # 3. Criação de Especialidades Padrão (Suporta o novo sistema de agendamento)
    especialidades_padrao = [
        {
            "nome": "Coleta de Preventivo (Papanicolau)",
            "area_atuacao": "Enfermagem",
            "descricao_preparo": "Evitar relações sexuais nas 48h anteriores. Não utilizar duchas higiênicas.",
            "recorrente": True,
            "intervalo_meses": 12
        },
        {
            "nome": "Consulta Ginecológica",
            "area_atuacao": "Medicina",
            "descricao_preparo": "Trazer exames anteriores se houver.",
            "recorrente": True,
            "intervalo_meses": 12
        },
        {
            "nome": "Sessão de Fisioterapia Pélvica",
            "area_atuacao": "Fisioterapia",
            "descricao_preparo": "Vir com roupas confortáveis.",
            "recorrente": False
        }
    ]

    especialidades_criadas = {}
    for dados in especialidades_padrao:
        esp_existente = Especialidade.query.filter_by(nome=dados["nome"]).first()
        if not esp_existente:
            esp_existente = Especialidade(
                nome=dados["nome"],
                area_atuacao=dados["area_atuacao"],
                descricao_preparo=dados["descricao_preparo"],
                recorrente=dados["recorrente"],
                intervalo_meses=dados.get("intervalo_meses")
            )
            db.session.add(esp_existente)
            print(f"Especialidade '{dados['nome']}' preparada para inserção.")
        especialidades_criadas[dados["nome"]] = esp_existente

    try:
        db.session.commit()
        print("✅ Especialidades inseridas com sucesso!")
    except Exception as e:
        db.session.rollback()
        print(f"❌ Erro ao salvar especialidades: {e}")

    # 4. Vincular Especialidades à Enfermeira
    enfermeira_usuario = usuarios_criados.get("Enfermeira")
    preventivo_esp = especialidades_criadas.get("Coleta de Preventivo (Papanicolau)")
    
    if enfermeira_usuario and preventivo_esp:
        # Verifica se o vínculo já não foi estabelecido na tabela associativa
        if preventivo_esp not in enfermeira_usuario.especialidades_vinculadas.all():
            enfermeira_usuario.especialidades_vinculadas.append(preventivo_esp)
            try:
                db.session.commit()
                print("✅ Enfermeira de teste vinculada à especialidade de Preventivo!")
            except Exception as e:
                db.session.rollback()
                print(f"⚠️ Erro ao vincular profissional: {e}")

    # 5. Criar Pacientes de Teste (Compatível com cadastro parcial e relacionamentos)
    # Buscamos a Coordenadora Geral recém-criada para ser a dona do cadastro das pacientes
    coordenadora_cadastradora = usuarios_criados.get("Coordenadora")
    id_cadastrador = coordenadora_cadastradora.id if coordenadora_cadastradora else 1

    pacientes_teste = [
        {
            "nome": "Maria de Oliveira",
            "cpf": "12345678901",
            "telefone": "48999999999",
            "data_nascimento": date(1985, 5, 15),
            "cadastro_parcial": False,
            "status": "Ativo",
            "usuario_id": id_cadastrador
        },
        {
            "nome": "Ana Souza (Cadastro Rápido)",
            "cpf": "98765432100",
            "telefone": "48988888888",
            "data_nascimento": None,  # Permitido para cadastro rápido (parcial)
            "cadastro_parcial": True,
            "status": "Ativo",
            "usuario_id": id_cadastrador
        }
    ]

    for dados in pacientes_teste:
        paciente_existente = Paciente.query.filter_by(cpf=dados["cpf"]).first() if dados["cpf"] else None
        if not paciente_existente:
            paciente = Paciente(
                nome=dados["nome"],
                cpf=dados["cpf"],
                telefone=dados["telefone"],
                data_nascimento=dados["data_nascimento"],
                cadastro_parcial=dados["cadastro_parcial"],
                status=dados["status"],
                usuario_id=dados["usuario_id"]  # Agora passa o ID do usuário cadastrador
            )
            db.session.add(paciente)
            print(f"Paciente '{dados['nome']}' preparado para inserção.")

    try:
        db.session.commit()
        print("✅ Pacientes de teste inseridos com sucesso!")
        print("\n🚀 BANCO DE DADOS TOTALMENTE ESTRUTURADO E POPULADO!")
    except Exception as e:
        db.session.rollback()
        print(f"❌ Erro ao salvar pacientes de teste: {e}")