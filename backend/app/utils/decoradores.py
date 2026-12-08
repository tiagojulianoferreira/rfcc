from functools import wraps
from flask import jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from app.auth.models import Usuario

def requer_perfil_db(nomes_perfis_autorizados):
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            # 1. Garante que o token JWT é válido
            verify_jwt_in_request()
            
            # 2. Pega o ID do usuário de dentro do token (o campo 'sub')
            usuario_id = get_jwt_identity()
            
            # 3. Busca o usuário e o perfil dele direto no banco de dados
            usuario = Usuario.query.get(usuario_id)
            if not usuario or not usuario.perfil:
                return jsonify({'msg': 'Usuário ou perfil não encontrado no sistema.'}), 404
            
            perfil_atual = usuario.perfil.nome # Ex: 'Atendente'
            
            # 4. Valida se o perfil do banco está na lista de autorizados da rota
            if perfil_atual not in nomes_perfis_autorizados:
                return jsonify({
                    'msg': f'Acesso negado. O perfil {perfil_atual} não tem permissão para esta ação.'
                }), 403 # HTTP 403 Forbidden
                
            return f(*args, **kwargs)
        return decorated_function
    return decorator