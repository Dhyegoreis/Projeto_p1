import { FindManyOptions, ObjectLiteral, Repository } from "typeorm";

//interface: o "formato" do que o paginate devolve.
//Deu certo → status 200 com data e meta. Deu errado → status 400/404 com error.
export interface PaginationResult<T> {
    status: number;
    error?: string;
    data?: T[];
    meta?: { page: number; limit: number; total: number; lastPage: number };
}

//serviço da paginação: os mesmos passos para qualquer tabela.
//<T> = a entity da tabela (User, Product...), então funciona com qualquer repo.
export async function paginate<T extends ObjectLiteral>(
    repo: Repository<T>,
    page: number,
    limit: number,
    options: FindManyOptions<T> = {}, //extras da tabela: order, relations...
): Promise<PaginationResult<T>> {
    //contar o total de registros no banco de dados
    const total = await repo.count();

    //verificar se existem registros
    if (total === 0) return { status: 404, error: "Nenhum registro encontrado" };

    //calcular a última página
    const lastPage = Math.ceil(total / limit);

    //verificar se a página solicitada é válida
    if (!Number.isInteger(page) || page < 1 || page > lastPage) {
        return { status: 400, error: `Página inválida. Escolha uma página entre 1 e ${lastPage}` };
    }

    //calcular o offset (a partir de qual registro começar a busca)
    const offset = (page - 1) * limit;

    //buscar só a página: skip = OFFSET (quantos pular), take = LIMIT (quantos trazer)
    const data = await repo.find({ ...options, skip: offset, take: limit });

    return { status: 200, data, meta: { page, limit, total, lastPage } };
}
