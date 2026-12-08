"""
Module: app.relatorios.routes
Description: Endpoints para geração da Síntese Numérica de Atendimentos e exportações oficiais em CSV e PDF para Prestação de Contas.
"""

import io
import csv
from datetime import datetime, timezone
from flask import jsonify, request, Response, send_file
from flask_jwt_extended import jwt_required
from sqlalchemy import extract, func

from app.relatorios import relatorios_bp
from app.pacientes.models import Procedimento, ProntuarioItem, prontuario_procedimentos
from app.utils.decoradores import requer_perfil_db
from app.extensions import db

# ReportLab para geração profissional de PDFs
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle


# =============================================================================
# FUNÇÃO AUXILIAR: GERAR MATRIZ DA SÍNTESE NUMÉRICA
# =============================================================================
def calcular_matriz_sintese(ano: int) -> dict:
    """
    Executa query agregada no banco de dados para calcular a Síntese Numérica de Atendimentos do ano.
    """
    procedimentos = Procedimento.query.order_by(
        Procedimento.ordem_exibicao.asc(), 
        Procedimento.nome.asc()
    ).all()

    resultados_query = db.session.query(
        Procedimento.id.label('procedimento_id'),
        extract('month', ProntuarioItem.data_registro).label('mes'),
        func.count(ProntuarioItem.id).label('total')
    ).join(
        prontuario_procedimentos, 
        Procedimento.id == prontuario_procedimentos.c.procedimento_id
    ).join(
        ProntuarioItem, 
        ProntuarioItem.id == prontuario_procedimentos.c.prontuario_id
    ).filter(
        extract('year', ProntuarioItem.data_registro) == ano
    ).group_by(
        Procedimento.id, 
        extract('month', ProntuarioItem.data_registro)
    ).all()

    mapa_contagem = {}
    for r in resultados_query:
        proc_id = r.procedimento_id
        mes_idx = int(r.mes)
        if proc_id not in mapa_contagem:
            mapa_contagem[proc_id] = {m: 0 for m in range(1, 13)}
        mapa_contagem[proc_id][mes_idx] = r.total

    matriz_final = []
    totais_mensais = {m: 0 for m in range(1, 13)}
    total_geral_ano = 0

    NOMES_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

    for proc in procedimentos:
        counts = mapa_contagem.get(proc.id, {m: 0 for m in range(1, 13)})
        sum_proc = sum(counts.values())

        if sum_proc > 0 or proc.ativo:
            counts_nominais = {NOMES_MESES[m-1]: counts[m] for m in range(1, 13)}
            
            matriz_final.append({
                'procedimento_id': proc.id,
                'procedimento_nome': proc.nome,
                'ordem_exibicao': proc.ordem_exibicao,
                'meses': counts_nominais,
                'total_procedimento': sum_proc
            })
            
            for m in range(1, 13):
                totais_mensais[m] += counts[m]
            total_geral_ano += sum_proc

    totais_mensais_nominais = {NOMES_MESES[m-1]: totais_mensais[m] for m in range(1, 13)}

    return {
        'ano': ano,
        'totais_mensais': totais_mensais_nominais,
        'total_geral_ano': total_geral_ano,
        'dados': matriz_final
    }


# =============================================================================
# ENDPOINT: SÍNTESE NUMÉRICA (GET /api/relatorios/atendimentos/sintese)
# =============================================================================
@relatorios_bp.route('/atendimentos/sintese', methods=['GET'])
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def obter_sintese_numerica():
    """
    Retorna os dados consolidados da Síntese Numérica de Atendimentos
    ---
    tags:
      - Relatórios & Prestação de Contas
    summary: Consulta síntese numérica de atendimentos ano/mês
    security:
      - Bearer: []
    parameters:
      - name: ano
        in: query
        type: integer
        required: false
        description: "Ano de apuração (Padrão: ano atual)"
    responses:
      200:
        description: Matriz numérica montada com sucesso
      401:
        description: Token JWT não fornecido ou inválido
      403:
        description: Acesso permitido apenas para Coordenadora e Enfermeira
      500:
        description: Erro na consulta ao banco de dados
    """
    try:
        ano = request.args.get('ano', type=int) or datetime.now(timezone.utc).year
        matriz = calcular_matriz_sintese(ano)
        return jsonify(matriz), 200
    except Exception as e:
        print(f"[ERRO SINTESE NUMERICA]: {str(e)}")
        return jsonify({'msg': 'Erro interno ao calcular síntese numérica.', 'error': str(e)}), 500


# =============================================================================
# ENDPOINT: EXPORTAR CSV (GET /api/relatorios/atendimentos/exportar/csv)
# =============================================================================
@relatorios_bp.route('/atendimentos/exportar/csv', methods=['GET'])
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def exportar_csv():
    """
    Exporta a listagem detalhada de todos os atendimentos do ano em formato CSV
    ---
    tags:
      - Relatórios & Prestação de Contas
    summary: Baixar arquivo CSV analítico
    security:
      - Bearer: []
    parameters:
      - name: ano
        in: query
        type: integer
        required: false
        description: "Ano de apuração (Padrão: ano atual)"
    responses:
      200:
        description: Arquivo CSV retornado com sucesso para download
      401:
        description: Não autorizado
      500:
        description: Erro ao gerar o arquivo CSV
    """
    try:
        ano = request.args.get('ano', type=int) or datetime.now(timezone.utc).year

        atendimentos_query = db.session.query(
            ProntuarioItem.id.label('id_atendimento'),
            ProntuarioItem.data_registro,
            Procedimento.nome.label('procedimento_nome')
        ).join(
            prontuario_procedimentos,
            ProntuarioItem.id == prontuario_procedimentos.c.prontuario_id
        ).join(
            Procedimento,
            Procedimento.id == prontuario_procedimentos.c.procedimento_id
        ).filter(
            extract('year', ProntuarioItem.data_registro) == ano
        ).order_by(
            ProntuarioItem.data_registro.asc()
        ).all()

        output = io.StringIO()
        # Injeta UTF-8 BOM (\ufeff) para compatibilidade nativa com acentuação no Excel
        output.write('\ufeff')
        
        writer = csv.writer(output, delimiter=';', quoting=csv.QUOTE_MINIMAL)
        
        # Cabeçalho do CSV
        writer.writerow(['ID_Atendimento', 'Data_Registro', 'Mes', 'Ano', 'Procedimento'])

        for row in atendimentos_query:
            dt = row.data_registro
            writer.writerow([
                row.id_atendimento,
                dt.strftime('%d/%m/%Y %H:%M') if dt else '',
                dt.strftime('%m') if dt else '',
                dt.strftime('%Y') if dt else '',
                row.procedimento_nome
            ])

        output.seek(0)
        filename = f"prestacao_contas_atendimentos_{ano}.csv"

        return Response(
            output.getvalue(),
            mimetype="text/csv; charset=utf-8",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
    except Exception as e:
        print(f"[ERRO EXPORTAR CSV]: {str(e)}")
        return jsonify({'msg': 'Erro ao gerar relatório CSV.', 'error': str(e)}), 500


# =============================================================================
# ENDPOINT: EXPORTAR PDF OFICIAL (GET /api/relatorios/atendimentos/exportar/pdf)
# =============================================================================
@relatorios_bp.route('/atendimentos/exportar/pdf', methods=['GET'])
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def exportar_pdf():
    """
    Gera o relatório em PDF da Síntese Numérica no formato oficial da RFCC
    ---
    tags:
      - Relatórios & Prestação de Contas
    summary: Baixar relatório oficial em PDF
    security:
      - Bearer: []
    parameters:
      - name: ano
        in: query
        type: integer
        required: false
        description: "Ano de apuração (Padrão: ano atual)"
    responses:
      200:
        description: Documento PDF gerado com sucesso
      401:
        description: Não autorizado
      500:
        description: Erro na geração do documento PDF
    """
    try:
        ano = request.args.get('ano', type=int) or datetime.now(timezone.utc).year
        matriz = calcular_matriz_sintese(ano)

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=landscape(A4),
            rightMargin=30,
            leftMargin=30,
            topMargin=30,
            bottomMargin=30
        )

        elements = []
        styles = getSampleStyleSheet()

        # Estilos Customizados
        title_style = ParagraphStyle(
            'TitleStyle',
            parent=styles['Heading1'],
            fontSize=13,
            alignment=1,  # Centralizado
            spaceAfter=15
        )

        cell_style = ParagraphStyle(
            'TableCellStyle',
            parent=styles['Normal'],
            fontSize=8,
            leading=10
        )

        header_text = f"<b>REDE FEMININA DE COMBATE AO CÂNCER DE TUBARÃO</b><br/>" \
                      f"<font size=11>SÍNTESE NUMÉRICA DE ATENDIMENTOS ({ano})</font>"
        elements.append(Paragraph(header_text, title_style))
        elements.append(Spacer(1, 10))

        # Montagem da Tabela Dinâmica
        headers = ['Procedimento', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez', 'Total']
        table_data = [headers]

        NOMES_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

        # Linhas de Procedimentos (Wrap do nome em Paragraph para evitar corte na célula)
        for item in matriz['dados']:
            proc_p = Paragraph(item['procedimento_nome'], cell_style)
            row = [proc_p]
            for m in NOMES_MESES:
                val = item['meses'][m]
                row.append(str(val) if val > 0 else '-')
            row.append(str(item['total_procedimento']))
            table_data.append(row)

        # Linha de Totais Mensais
        total_row = ['TOTAL GERAL']
        for m in NOMES_MESES:
            val = matriz['totais_mensais'][m]
            total_row.append(str(val) if val > 0 else '-')
        total_row.append(str(matriz['total_geral_ano']))
        table_data.append(total_row)

        # Configuração Visual da Tabela
        t = Table(table_data, colWidths=[180] + [42]*12 + [50])
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#f2f2f2")),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.black),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('ALIGN', (0, 1), (0, -1), 'LEFT'),  # Alinha o nome do procedimento à esquerda
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 8),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#888888")),
            ('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold'),  # Destaque na linha de totais
            ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor("#e6e6e6")),
        ]))

        elements.append(t)

        # Rodapé
        elements.append(Spacer(1, 20))
        data_emissao = datetime.now().strftime('%d/%m/%Y às %H:%M')
        rodape_text = f"<font size=8 color='#555555'>Relatório oficial emitido pelo Sistema de Gestão RFCC em {data_emissao}</font>"
        elements.append(Paragraph(rodape_text, styles['Normal']))

        doc.build(elements)
        buffer.seek(0)

        filename = f"sintese_numerica_{ano}.pdf"
        return send_file(
            buffer,
            as_attachment=True,
            download_name=filename,
            mimetype='application/pdf'
        )
    except Exception as e:
        print(f"[ERRO EXPORTAR PDF]: {str(e)}")
        return jsonify({'msg': 'Erro ao gerar relatório em PDF.', 'error': str(e)}), 500