$(document).ready(function() {
    console.log("Grandmaster Chess script initialized.");

    // --- Navigation Logic ---
    $('.nav-links a').on('click', function(e) {
        e.preventDefault();
        const target = $(this).data('section');
        
        $('.nav-links a').removeClass('active');
        $(this).addClass('active');
        
        $('section').removeClass('active-section');
        $(`#section-${target}`).addClass('active-section');
        
        // Re-initialize board on section change to fix size issues
        if (target === 'play') initPlay();
        if (target === 'watch') initWatch();
        if (target === 'bots') initBots();
    });

    // --- Chess Utilities ---
    function updateHistory(historyId, game) {
        const historyElement = $(`#${historyId}`);
        historyElement.empty();
        const history = game.history();
        for (let i = 0; i < history.length; i++) {
            historyElement.append(`<span>${history[i]}</span>`);
        }
        historyElement.scrollTop(historyElement[0].scrollHeight);
    }

    // --- 1. Play Section (PvP) ---
    let playBoard = null;
    let playGame = new Chess();

    function initPlay() {
        console.log("Initializing Play Board...");
        if (typeof Chessboard === 'undefined') {
            console.error("Chessboard library not loaded!");
            return;
        }
        const config = {
            draggable: true,
            position: 'start',
            onDragStart: onDragStart,
            onDrop: onDrop,
            onSnapEnd: onSnapEnd,
            pieceTheme: 'https://chessboardjs.com/img/chesspieces/wikipedia/{piece}.png'
        };
        playBoard = Chessboard('play-board', config);
        updateStatus();
    }

    function onDragStart(source, piece, position, orientation) {
        if (playGame.game_over()) return false;
        if ((playGame.turn() === 'w' && piece.search(/^b/) !== -1) ||
            (playGame.turn() === 'b' && piece.search(/^w/) !== -1)) {
            return false;
        }
    }

    function onDrop(source, target) {
        const move = playGame.move({
            from: source,
            to: target,
            promotion: 'q'
        });
        if (move === null) return 'snapback';
        updateStatus();
        updateHistory('play-history', playGame);
    }

    function onSnapEnd() {
        playBoard.position(playGame.fen());
    }

    function updateStatus() {
        let status = '';
        const moveColor = playGame.turn() === 'w' ? 'White' : 'Black';

        if (playGame.in_checkmate()) {
            status = `Game over, ${moveColor} is in checkmate.`;
        } else if (playGame.in_draw()) {
            status = 'Game over, drawn position';
        } else {
            status = `${moveColor} to move`;
            if (playGame.in_check()) {
                status += `, ${moveColor} is in check`;
            }
        }
        $('#section-play .status').text(status);
    }

    $('#reset-play').on('click', function() {
        playGame.reset();
        playBoard.start();
        updateStatus();
        $('#play-history').empty();
    });

    // --- 2. Watch Section (Famous Games) ---
    let watchBoard = null;
    let watchGame = new Chess();
    const pgn = '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 11. c4 c6 12. cxb5 axb5 13. Nc3 Bb7 14. Bg5 b4 15. Nb1 h6 16. Bh4 c5 17. dxe5 Nxe4 18. Bxe7 Qxe7 19. exd6 Qf6 20. Nbd2 Nxd6 21. Nc4 Nxc4 22. Bxc4 Nb6 23. Ne5 Rae8 24. Bxf7+ Rxf7 25. Nxf7 Rxe1+ 26. Qxe1 Kxf7 27. Qe3 Qg5 28. Qxg5 hxg5 29. b3 Ke6 30. a3 Kd6 31. axb4 cxb4 32. Ra5 Nd5 33. f3 Bc8 34. Kf2 Bf5 35. Ra7 g6 36. Ra6+ Kc5 37. Ke1 Nf4 38. g3 Nxh3 39. Kd2 Kb5 40. Rd6 Kc5 41. Ra6 Nf2 42. g4 Bd3 43. Re6';
    
    let moveIndex = -1;
    let watchMoves = [];
    let watchInterval = null;

    function initWatch() {
        watchGame.load_pgn(pgn);
        watchMoves = watchGame.history();
        watchGame.reset();
        
        const config = {
            position: 'start',
            draggable: false,
            pieceTheme: 'https://chessboardjs.com/img/chesspieces/wikipedia/{piece}.png'
        };
        watchBoard = Chessboard('watch-board', config);
        renderWatchHistory();
    }

    function renderWatchHistory() {
        const hist = $('#watch-history');
        hist.empty();
        watchMoves.forEach((m, i) => {
            const span = $(`<span data-index="${i}">${m}</span>`);
            if (i === moveIndex) span.addClass('active-move');
            hist.append(span);
        });
    }

    function goToMove(index) {
        if (index < -1 || index >= watchMoves.length) return;
        moveIndex = index;
        watchGame.reset();
        for (let i = 0; i <= index; i++) {
            watchGame.move(watchMoves[i]);
        }
        watchBoard.position(watchGame.fen());
        renderWatchHistory();
        
        // Highlight active move
        $('.history-list span').removeClass('active-move');
        $(`.history-list span[data-index="${index}"]`).addClass('active-move');
    }

    $('#watch-next').on('click', () => goToMove(moveIndex + 1));
    $('#watch-prev').on('click', () => goToMove(moveIndex - 1));
    $('#watch-start').on('click', () => goToMove(-1));
    $('#watch-end').on('click', () => goToMove(watchMoves.length - 1));

    $('#watch-play').on('click', function() {
        if (watchInterval) {
            clearInterval(watchInterval);
            watchInterval = null;
            $(this).text('Play');
        } else {
            $(this).text('Pause');
            watchInterval = setInterval(() => {
                if (moveIndex < watchMoves.length - 1) {
                    goToMove(moveIndex + 1);
                } else {
                    clearInterval(watchInterval);
                    watchInterval = null;
                    $(this).text('Play');
                }
            }, 1000);
        }
    });

    // --- 3. Play Bots Section (AI) ---
    let botBoard = null;
    let botGame = new Chess();

    const pieceValues = {
        p: 10,
        n: 30,
        b: 30,
        r: 50,
        q: 90,
        k: 900
    };

    function evaluateBoard(game) {
        let totalEvaluation = 0;
        const board = game.board();
        for (let i = 0; i < 8; i++) {
            for (let j = 0; j < 8; j++) {
                const piece = board[i][j];
                if (piece) {
                    const val = pieceValues[piece.type];
                    totalEvaluation += (piece.color === 'w' ? val : -val);
                }
            }
        }
        return totalEvaluation;
    }

    function minimax(game, depth, isMaximizing) {
        if (depth === 0) return -evaluateBoard(game);

        const moves = game.moves();
        if (isMaximizing) {
            let bestMove = -9999;
            for (let i = 0; i < moves.length; i++) {
                game.move(moves[i]);
                bestMove = Math.max(bestMove, minimax(game, depth - 1, !isMaximizing));
                game.undo();
            }
            return bestMove;
        } else {
            let bestMove = 9999;
            for (let i = 0; i < moves.length; i++) {
                game.move(moves[i]);
                bestMove = Math.min(bestMove, minimax(game, depth - 1, !isMaximizing));
                game.undo();
            }
            return bestMove;
        }
    }

    function getBestMove(game) {
        const moves = game.moves();
        let bestMove = null;
        let bestValue = -9999;

        for (let i = 0; i < moves.length; i++) {
            const move = moves[i];
            game.move(move);
            const boardValue = minimax(game, 2, false);
            game.undo();
            if (boardValue > bestValue) {
                bestValue = boardValue;
                bestMove = move;
            }
        }
        return bestMove;
    }

    function initBots() {
        const config = {
            draggable: true,
            position: 'start',
            onDragStart: onBotDragStart,
            onDrop: onBotDrop,
            onSnapEnd: onBotSnapEnd,
            pieceTheme: 'https://chessboardjs.com/img/chesspieces/wikipedia/{piece}.png'
        };
        botBoard = Chessboard('bot-board', config);
    }

    function onBotDragStart(source, piece, position, orientation) {
        if (botGame.game_over() || botGame.turn() === 'b') return false;
    }

    function makeBotMove() {
        if (botGame.game_over()) return;

        const move = getBestMove(botGame);
        botGame.move(move);
        botBoard.position(botGame.fen());
        updateHistory('bot-history', botGame);
        updateBotStatus();
    }

    function onBotDrop(source, target) {
        const move = botGame.move({
            from: source,
            to: target,
            promotion: 'q'
        });
        if (move === null) return 'snapback';

        updateHistory('bot-history', botGame);
        updateBotStatus();
        
        // Bot responds after a small delay
        window.setTimeout(makeBotMove, 250);
    }

    function onBotSnapEnd() {
        botBoard.position(botGame.fen());
    }

    function updateBotStatus() {
        let status = '';
        if (botGame.in_checkmate()) status = 'Checkmate!';
        else if (botGame.in_draw()) status = 'Draw!';
        else status = botGame.turn() === 'w' ? 'Your turn (White)' : 'Bot thinking...';
        $('.bot-status').text(status);
    }

    $('#reset-bot').on('click', function() {
        botGame.reset();
        botBoard.start();
        updateBotStatus();
        $('#bot-history').empty();
    });

    // Initialize the first section
    initPlay();
});
